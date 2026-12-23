import type { Template } from '@/core/templates'
import cameraRoll from './camera-roll.json'
import contactStrip from './contact-strip.json'
import issueOne from './issue-one.json'
import longWayHome from './long-way-home.json'

// JSON imports widen literals ("4:5" becomes string), so the cast is needed.
// templates.test.ts validates every file for real.
export const templates = [cameraRoll, longWayHome, contactStrip, issueOne] as unknown as Template[]
