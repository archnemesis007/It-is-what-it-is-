#!/usr/bin/env python3
"""Uses TouchGrass on an Android emulator the way a person would, and checks the phone
with adb: set up the sandbox, clone an app into it, freeze and launch it, then update
TouchGrass from a test web server. Run by scripts/smoke-test.sh on GitHub Actions.

On failure it reports the screen's text and the log as GitHub annotations."""

import functools
import hashlib
import http.server
import json
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import traceback
import xml.etree.ElementTree as ET
from contextlib import contextmanager
from pathlib import Path

APP = "io.github.archnemesis007.touchgrass"
CANARY = "io.github.archnemesis007.canary"
ROOT = Path(__file__).resolve().parent.parent
RESULTS = ROOT / "smoke-results"
PORT = 8000  # the smoke build looks for updates at http://10.0.2.2:8000/
LAUNCHERS = {"com.google.android.apps.nexuslauncher", "com.android.launcher3"}

passed = []
current_step = "start"
history = []  # screens seen and buttons pressed, for the failure report


class Failed(Exception):
    pass


def adb(*args, check=True, timeout=180):
    p = subprocess.run(["adb", *args], capture_output=True, text=True, errors="replace", timeout=timeout)
    if check and p.returncode != 0:
        raise Failed(f"adb {' '.join(args)}: {p.stderr.strip() or p.stdout.strip()}")
    return p.stdout


def shell(command, **kwargs):
    return adb("shell", command, **kwargs)


# ---- the screen ----

class Node:
    def __init__(self, element):
        self.text = element.get("text", "")
        self.desc = element.get("content-desc", "")
        self.id = element.get("resource-id", "").split(":id/")[-1]
        self.package = element.get("package", "")
        self.clickable = element.get("clickable") == "true"
        x1, y1, x2, y2 = map(int, re.findall(r"\d+", element.get("bounds", "[0,0][0,0]")))
        self.center = ((x1 + x2) // 2, (y1 + y2) // 2)


def read_screen(options):
    """The screen's elements, or what uiautomator said if it couldn't read them."""
    out = shell(f"rm -f /sdcard/ui.xml; uiautomator dump {options} /sdcard/ui.xml 2>&1; "
                "cat /sdcard/ui.xml 2>/dev/null", check=False)
    start = out.find("<?xml")
    if start >= 0:
        try:
            return [Node(e) for e in ET.fromstring(out[start:]).iter("node")], ""
        except ET.ParseError as e:
            return [], str(e)
    return [], out.strip()


def dump():
    # The last attempt reads every window, not just the active one
    for options in ("", "", "--windows"):
        nodes, problem = read_screen(options)
        if nodes:
            return nodes
        time.sleep(1)
    remember(f"can't read the screen: {problem[:150]} | {top_activity()[:150]}")
    return []


def find(nodes, id=None, text=None, desc=None, package=APP):
    for n in nodes:
        if ((id is None or n.id == id)
                and (text is None or n.text.casefold() == text.casefold())
                and (desc is None or n.desc == desc)
                and (package is None or n.package == package)):
            return n
    return None


def tap(node):
    shell("input tap %d %d" % node.center)
    time.sleep(1.5)


def screen_size():
    w, h = re.findall(r"(\d+)x(\d+)", shell("wm size"))[-1]
    return int(w), int(h)


def swipe(from_y, to_y):
    w, h = screen_size()
    shell(f"input swipe {w // 2} {int(h * from_y)} {w // 2} {int(h * to_y)} 300")
    time.sleep(1.5)


def screenshot(name):
    RESULTS.mkdir(exist_ok=True)
    png = subprocess.run(["adb", "exec-out", "screencap", "-p"], capture_output=True, timeout=60).stdout
    (RESULTS / f"{len(list(RESULTS.glob('*.png'))):02d}-{name.replace(' ', '-')}.png").write_bytes(png)


# How many Tab presses reach "Install" on an install prompt the test can't read
tabs_to_install = 2
# What happened with the sandbox's notification prompts, for the report
prompts = []


def note_prompt(entry):
    prompts.append(f"[{current_step}] {entry}")
    remember(entry)


def notification_grant(user):
    m = re.search(rf"User {user}:.*?POST_NOTIFICATIONS: granted=(\w+)(?:, flags=\[([^\]]*)\])?",
                  shell(f"dumpsys package {APP}"), re.S)
    return f"granted={m[1]} flags={(m[2] or '').strip()}" if m else "not listed"


def answer_unreadable_prompt(nodes):
    """uiautomator may not see Android's prompts inside the sandbox. Answer them anyway."""
    match = re.search(r"\bu(\d+) ([\w.]+)/([\w.]+)", top_activity())
    if not match:
        return False
    user, package, activity = match.groups()
    if user == "0" or any(n.package == package for n in nodes):
        return False
    if "GrantPermissions" in activity:
        starts = [line for line in adb("logcat", "-d", "-s", "ActivityTaskManager:I", check=False).splitlines()
                  if "START" in line and "GrantPermissions" in line]
        asker = re.search(r"from uid (\d+)", starts[-1]) if starts else None
        uid = re.search(r"\buserId=(\d+)", shell(f"dumpsys package {APP}"))
        note_prompt(f"unreadable permission prompt in user {user}, asked by uid {asker[1] if asker else '?'} "
                    f"(TouchGrass is app {uid[1] if uid else '?'}); before: {notification_grant(user)}")
        out = shell(f"pm grant --user {user} {APP} android.permission.POST_NOTIFICATIONS 2>&1", check=False)
        time.sleep(3)
        note_prompt(f"pm grant said '{out.strip()[:200]}'; now: {notification_grant(user)}")
        if "GrantPermissions" in top_activity():
            shell("input keyevent BACK")
            time.sleep(2)
            note_prompt(f"pressed Back; now: {notification_grant(user)}")
        return True
    if "packageinstaller" in package:
        time.sleep(3)  # let the prompt finish loading
        remember(f"pressing Tab {tabs_to_install} times and Enter on an unreadable {activity}")
        shell("input keyevent " + "61 " * tabs_to_install + "66")
        time.sleep(5)
        return True
    return False


def answer_system_dialogs(nodes):
    """Presses the buttons on Android's own dialogs (never on TouchGrass's)."""
    if answer_unreadable_prompt(nodes):
        return
    others = [n for n in nodes if n.package and n.package != APP and n.package not in LAUNCHERS]
    if any("isn't responding" in n.text for n in others):
        button = find(others, text="Wait", package=None)
        if button:
            remember("an app is not responding: waiting")
            tap(button)
            return
    for label in ("Accept & continue", "Accept and continue", "Accept", "I agree", "Agree", "Next",
                  "Continue", "Allow", "Install", "Update", "Done", "Got it", "OK", "Skip", "More"):
        for n in others:
            if n.clickable and n.text.casefold() == label.casefold():
                remember(f"pressing '{n.text}' ({n.package})")
                tap(n)
                return
    if any(n.package == "com.android.managedprovisioning" for n in others):
        swipe(0.8, 0.3)  # the button may be below the fold


def remember(entry):
    if not history or history[-1] != entry:
        history.append(entry)
        print("  ", entry, flush=True)


def wait_for(what, condition, timeout=60, handle=None):
    deadline = time.time() + timeout
    while True:
        nodes = dump()
        texts = [n.text or n.desc for n in nodes if n.text or n.desc]
        if texts:
            remember(f"{sorted({n.package.rsplit('.', 1)[-1] for n in nodes})}: {texts[:4]}"[:200])
        result = condition(nodes)
        if result:
            return result
        if time.time() > deadline:
            raise Failed(f"timed out waiting for {what}")
        if handle:
            handle(nodes)
        time.sleep(1.5)


# ---- the phone ----

def top_activity():
    out = shell("dumpsys activity activities", check=False)
    m = re.search(r"(?:topResumedActivity|mResumedActivity)[=:].*", out)
    return m.group(0) if m else ""


def work_user():
    ids = [int(i) for i in re.findall(r"UserInfo\{(\d+):", shell("pm list users"))]
    others = [i for i in ids if i != 0]
    return others[0] if others else None


def package_state(package, user):
    m = re.search(rf"User {user}:.*?\binstalled=(\w+).*?\bhidden=(\w+)", shell(f"dumpsys package {package}"))
    return {"installed": m[1] == "true", "hidden": m[2] == "true"} if m else {"installed": False, "hidden": False}


def open_app():
    shell(f"am start -W -n {APP}/.ui.MainActivity")


def dismiss_update_dialog(nodes):
    if find(nodes, text="Update available"):
        tap(find(nodes, text="Later"))


def open_tab(tab):
    """'work' is the Sandbox tab, 'main' is the Main tab."""
    def handle(nodes):
        dismiss_update_dialog(nodes)
        answer_system_dialogs(nodes)
    tap(wait_for(f"the {tab} tab", lambda ns: find(ns, id=f"bottom_navigation_{tab}"), 90, handle))


def choose(package, item):
    """Taps an app in the list on screen, then an item in its menu."""
    node = None
    for attempt in range(15):
        node = find(dump(), id="list_app_package", text=package)
        if node:
            break
        if attempt in (5, 10):
            for _ in range(4):
                swipe(0.35, 0.85)  # back to the top, and pull to refresh
        elif attempt > 0:
            swipe(0.75, 0.35)
        else:
            time.sleep(2)
    if not node:
        raise Failed(f"{package} is not in the app list")
    tap(node)
    tap(wait_for(f"the menu item '{item}'", lambda ns: find(ns, text=item), 20))


# ---- reporting ----

@contextmanager
def step(name):
    global current_step
    current_step = name
    print(f"== {name}", flush=True)
    yield
    screenshot(name)
    passed.append(name)


def annotate(level, title, message):
    for i in range(0, min(len(message), 3 * 3900), 3900):
        part = message[i:i + 3900].replace("%", "%25").replace("\r", "%0D").replace("\n", "%0A")
        print(f"::{level} title={title}::{part}", flush=True)


def report_failure(error):
    screenshot("failure")
    nodes = dump()
    texts = [f"{n.text or n.desc}" for n in nodes if n.text or n.desc]
    packages = sorted({n.package for n in nodes})
    log = adb("logcat", "-d", "-v", "brief", check=False)
    (RESULTS / "logcat.txt").write_text(log)
    interesting = re.compile(r"AndroidRuntime|archnemesis007|DevicePolicy|ActivityTaskManager: START|"
                             r"PackageInstaller|SecurityException|Background activity")
    # The test tool starts a Java process for every screen reading
    noise = re.compile(r"uiautomator|RuntimeInit|boot image|lock profiling|Shutting down VM|app_process")
    lines = [line[:250] for line in log.splitlines() if interesting.search(line) and not noise.search(line)]
    # Android's work profile setup and device policy log under these names
    setup = adb("logcat", "-d", "-v", "brief", "-s", "ManagedProvisioning:V", "DevicePolicyManager:V",
                "DevicePolicyManagerService:V", check=False).splitlines()
    device = shell("pm list features | grep -E 'managed|device_admin'; settings get secure user_setup_complete; "
                   "pm list users; dpm list-owners; dumpsys window windows | grep -E 'Window #|mCurrentFocus'",
                   check=False)[:2500]
    crash = adb("logcat", "-d", "-b", "crash", "-v", "brief", check=False).splitlines()[-30:]
    message = (f"Step '{current_step}' failed: {error}\n"
               f"Passed: {', '.join(passed) or 'nothing'}\n"
               f"Screen ({', '.join(packages)}): {texts}\n"
               f"Top: {top_activity()}\n"
               f"Device: {device}\n")
    annotate("error", "Emulator test failed", message)
    annotate("error", "Emulator screens", "\n".join(history[-60:]))
    annotate("error", "Sandbox permission prompts", "\n".join(prompts) or "none")
    annotate("error", "Emulator setup log", "\n".join(line[:300] for line in setup[-60:]))
    annotate("error", "Emulator log", "\n".join(crash + ["----"] + lines[-50:]))


# ---- the test ----

def serve_update(version_code, version_name):
    folder = Path(tempfile.mkdtemp())
    apk = ROOT / "out/smoke/new.apk"
    shutil.copy(apk, folder / "new.apk")
    (folder / "version.json").write_text(json.dumps({
        "versionCode": version_code,
        "versionName": version_name,
        "apk": f"http://10.0.2.2:{PORT}/new.apk",
        "sha256": hashlib.sha256(apk.read_bytes()).hexdigest(),
    }))
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(folder))
    server = http.server.ThreadingHTTPServer(("0.0.0.0", PORT), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()


def run(canary_apk):
    build = dict(line.split("=", 1) for line in (ROOT / "out/build.env").read_text().split())
    new_version = build["VERSION_NAME"] + "-next"
    serve_update(int(build["VERSION_CODE"]) + 1, new_version)

    shell("settings put global verifier_verify_adb_installs 0", check=False)
    # Like a real phone that has finished its first setup; Android requires it for work profiles
    shell("settings put secure user_setup_complete 1", check=False)
    shell("settings put system screen_off_timeout 1800000")
    shell("svc power stayon true")
    shell("wm dismiss-keyguard")
    adb("logcat", "-c", check=False)

    with step("install"):
        adb("install", str(ROOT / "out/smoke/old.apk"))
        adb("install", canary_apk)
        open_app()

    with step("setup screens"):
        for page in range(1, 5):
            tap(wait_for(f"setup page {page}", lambda ns: find(ns, id="setup_wizard_next"), 90,
                         answer_system_dialogs))

    with step("create the sandbox"):
        saw_dialog = False
        list_since = None
        last_relaunch = time.time()

        def app_ready(nodes):
            nonlocal saw_dialog, list_since
            if find(nodes, text="Setup failed"):
                raise Failed("TouchGrass says the sandbox could not be created")
            if find(nodes, text="Update available"):
                saw_dialog = True
                tap(find(nodes, text="Later"))
                return False
            if not find(nodes, id="bottom_navigation_work"):
                return False
            list_since = list_since or time.time()
            if not saw_dialog and time.time() - list_since > 45:
                raise Failed("the app never offered the update when it opened")
            return saw_dialog

        def handle(nodes):
            nonlocal last_relaunch
            answer_system_dialogs(nodes)
            # If Android leaves us on the home screen, open TouchGrass again, as a person would
            if time.time() - last_relaunch > 90 and any(p in top_activity() for p in LAUNCHERS):
                print("   (back on the home screen: opening TouchGrass again)")
                open_app()
                last_relaunch = time.time()

        wait_for("the app list after creating the sandbox", app_ready, 600, handle)
        work = work_user()
        if work is None:
            raise Failed("there is no work profile")
        if APP not in shell("dpm list-owners"):
            raise Failed("TouchGrass does not own the work profile")
        # Android asks a person to allow this the first time they clone or update
        for user in (0, work):
            shell(f"appops set --user {user} {APP} REQUEST_INSTALL_PACKAGES allow")
        # Note for the report: can uiautomator read windows inside the sandbox?
        shell(f"am start -W --user {work} -a android.settings.SETTINGS", check=False)
        time.sleep(3)
        readable = any(n.package == "com.android.settings" for n in dump())
        remember(f"sandbox windows readable: {readable}")
        shell("input keyevent HOME")
        time.sleep(2)
        open_app()

    with step("clone an app into the sandbox"):
        global tabs_to_install
        for tabs in (2, 1, 3):
            tabs_to_install = tabs
            choose(CANARY, "Clone into sandbox")
            try:
                wait_for("Canary to be installed in the sandbox",
                         lambda ns: package_state(CANARY, work)["installed"], 90, answer_system_dialogs)
                break
            except Failed as e:
                if tabs == 3:
                    raise
                remember(f"clone attempt with {tabs} Tab presses failed: {e}")
                open_app()

    with step("freeze it"):
        open_tab("work")
        choose(CANARY, "Freeze")
        wait_for("Canary to be frozen", lambda ns: package_state(CANARY, work)["hidden"], 30)

    with step("unfreeze and launch it"):
        choose(CANARY, "Unfreeze and Launch")
        wait_for("Canary on screen", lambda ns: CANARY in top_activity(), 60, answer_system_dialogs)
        if package_state(CANARY, work)["hidden"]:
            raise Failed("Canary is running but still marked frozen")
        shell("input keyevent HOME")
        time.sleep(3)

    with step("freeze it again"):
        open_app()
        open_tab("work")
        choose(CANARY, "Freeze")
        wait_for("Canary to be frozen", lambda ns: package_state(CANARY, work)["hidden"], 30)

    with step("update from Settings"):
        # On phone-width screens, Settings is in the ⋮ menu rather than on the toolbar
        button = wait_for("the Settings button",
                          lambda ns: find(ns, id="main_menu_settings") or find(ns, desc="Settings")
                          or find(ns, desc="More options"), 30)
        tap(button)
        if button.desc == "More options":
            tap(wait_for("Settings in the menu", lambda ns: find(ns, text="Settings"), 20))
        for _ in range(8):
            row = find(dump(), text="Check for updates")
            if row:
                break
            swipe(0.8, 0.3)
        else:
            raise Failed("no 'Check for updates' in Settings")
        tap(row)
        tap(wait_for("the Update button", lambda ns: find(ns, id="update_action", text="Update"), 60))
        wait_for("the new version to be installed",
                 lambda ns: f"versionName={new_version}" in shell(f"dumpsys package {APP}"),
                 240, answer_system_dialogs)

    with step("everything survived the update"):
        time.sleep(5)
        if not package_state(CANARY, work)["hidden"]:
            raise Failed("Canary was unfrozen by the update")
        if APP not in shell("dpm list-owners"):
            raise Failed("TouchGrass no longer owns the work profile")
        open_app()
        open_tab("work")
        wait_for("Canary in the sandbox list",
                 lambda ns: find(ns, id="list_app_package", text=CANARY) or swipe(0.75, 0.35), 90)

    with step("no crashes"):
        if APP in adb("logcat", "-d", "-b", "crash", check=False):
            raise Failed("TouchGrass crashed during the test (see the log)")


def main():
    RESULTS.mkdir(exist_ok=True)
    try:
        run(sys.argv[1])
    except Exception as e:  # report every failure the same way
        traceback.print_exc()
        report_failure(e)
        sys.exit(1)
    annotate("notice", "Emulator test passed", ", ".join(passed))
    annotate("notice", "Emulator screens", "\n".join(history[-60:]))
    annotate("notice", "Sandbox permission prompts", "\n".join(prompts) or "none")


if __name__ == "__main__":
    main()
