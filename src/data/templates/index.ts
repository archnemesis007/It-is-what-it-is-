import type { Template } from '@/core/templates'
import bigPicture from './big-picture.json'
import cameraRoll from './camera-roll.json'
import colourBlocks from './colour-blocks.json'
import contactStrip from './contact-strip.json'
import cutAndPaste from './cut-and-paste.json'
import dearDiary from './dear-diary.json'
import disposable from './disposable.json'
import doubleFeature from './double-feature.json'
import fourThings from './four-things.json'
import frontCover from './front-cover.json'
import gardenWall from './garden-wall.json'
import gate24 from './gate-24.json'
import goldenHour from './golden-hour.json'
import heartToHeart from './heart-to-heart.json'
import issueOne from './issue-one.json'
import kraftPages from './kraft-pages.json'
import longWayHome from './long-way-home.json'
import loudType from './loud-type.json'
import marginNotes from './margin-notes.json'
import nowShowing from './now-showing.json'
import oneYearOfUs from './one-year-of-us.json'
import pinnedRow from './pinned-row.json'
import postcardsHome from './postcards-home.json'
import questionTime from './question-time.json'
import quietArches from './quiet-arches.json'
import redThread from './red-thread.json'
import screenTime from './screen-time.json'
import softLaunch from './soft-launch.json'
import storyInThree from './story-in-three.json'
import tapedPolaroid from './taped-polaroid.json'
import theLetter from './the-letter.json'
import threeDaysIn from './three-days-in.json'
import tightSqueeze from './tight-squeeze.json'
import weekendPile from './weekend-pile.json'
import bigMoment from './big-moment.json'
import pinnedPrint from './pinned-print.json'
import tornPages from './torn-pages.json'
import tornStory from './torn-story.json'
import holidayDump from './holiday-dump.json'
import onTheWayHome from './on-the-way-home.json'
import placesWeWent from './places-we-went.json'
import souvenirShelf from './souvenir-shelf.json'
import beforeAfter from './before-after.json'
import filmLab from './film-lab.json'
import galleryExif from './gallery-exif.json'
import monthThatWas from './month-that-was.json'
import nowPlaying from './now-playing.json'
import tapeDay from './tape-day.json'
import theSetup from './the-setup.json'
import ticketStubs from './ticket-stubs.json'

// Newest first: the first ones are listed under New. Otherwise mix the categories, as this is also the
// order in which people scroll past them.
// JSON imports widen literals ("4:5" becomes string), so the cast is needed.
// templates.test.ts validates every file for real.
export const templates = [
  tornPages,
  tornStory,
  bigMoment,
  pinnedPrint,
  holidayDump,
  placesWeWent,
  souvenirShelf,
  onTheWayHome,
  monthThatWas,
  galleryExif,
  tapeDay,
  filmLab,
  beforeAfter,
  theSetup,
  ticketStubs,
  nowPlaying,
  kraftPages,
  quietArches,
  goldenHour,
  postcardsHome,
  heartToHeart,
  frontCover,
  pinnedRow,
  weekendPile,
  tapedPolaroid,
  loudType,
  cutAndPaste,
  oneYearOfUs,
  tightSqueeze,
  screenTime,
  redThread,
  marginNotes,
  disposable,
  nowShowing,
  fourThings,
  dearDiary,
  gate24,
  threeDaysIn,
  theLetter,
  storyInThree,
  questionTime,
  doubleFeature,
  softLaunch,
  bigPicture,
  gardenWall,
  colourBlocks,
  cameraRoll,
  longWayHome,
  contactStrip,
  issueOne,
] as unknown as Template[]
