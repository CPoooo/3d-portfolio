/**
 * Landing in the world (spec 11).
 *
 * A full page load of "/" sends a visitor who can play straight to /play,
 * before anything paints. The decision has to run as an inline script in the
 * document head, so it can't import resolveMode. Instead the script is built
 * here and a unit test runs it against the same table of cases as
 * landsInWorld, which does use resolveMode: the two can't drift apart.
 */
import { MODE_KEY, resolveMode } from "./mode"

/** Where a capable first-time visitor lands. */
export const WORLD_PATH = "/play"

/** After this long, the arrival screen offers the website more loudly. */
export const ARRIVAL_SLOW_MS = 6000

/** Crawlers and link-preview fetchers stay on the server-rendered website. */
export const BOT_PATTERN = /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|vercel-screenshot|lighthouse/i

/** The data attribute set on <html> while the browser is on its way to the world. */
export const ARRIVING_ATTR = "data-arriving"

export type LandingEnv = {
  path: string
  hash: string
  /** The page the visitor came from on this site, as a path. Empty for anywhere else. */
  from?: string
  userAgent: string
  stored: string | null
  reducedMotion: boolean
  webgl: boolean
  saveData?: boolean
  deviceMemory?: number
  hardwareConcurrency?: number
}

/**
 * Should this page load go to the world? Only a full load of "/" with no
 * #section (a #section means "show me that part of the website"), from a
 * person, on a device that resolveMode would put in Play.
 *
 * Coming from the world means they pressed the way out, so they stay. On a slow
 * phone that press can land before React does, when the link is still a plain
 * link and nothing has remembered the choice yet.
 */
export function landsInWorld(env: LandingEnv) {
  if (env.path !== "/" || env.hash || env.from === WORLD_PATH) return false
  if (BOT_PATTERN.test(env.userAgent)) return false
  return resolveMode(env) === "play"
}

/**
 * The inline head script. Plain ES5, no imports, never throws: any error
 * leaves the visitor on the website, which always works.
 */
export function arrivalScript() {
  return `(function(){try{
var l=location;if(l.pathname!=="/"||l.hash)return;
if((document.referrer||"").split("?")[0]===l.origin+${JSON.stringify(WORLD_PATH)}){try{localStorage.setItem(${JSON.stringify(MODE_KEY)},"lame")}catch(e){}return}
var n=navigator;if(${BOT_PATTERN}.test(n.userAgent||""))return;
var s=null;try{s=localStorage.getItem(${JSON.stringify(MODE_KEY)})}catch(e){}
if(s==="lame")return;
if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;
var c=n.connection;if(c&&c.saveData)return;
if(n.deviceMemory!==undefined&&n.deviceMemory<=2)return;
if(n.hardwareConcurrency!==undefined&&n.hardwareConcurrency<=2)return;
var g=false;try{var x=document.createElement("canvas");g=!!(x.getContext("webgl2")||x.getContext("webgl"))}catch(e){}
if(!g)return;
document.documentElement.setAttribute(${JSON.stringify(ARRIVING_ATTR)},"");
l.replace(${JSON.stringify(WORLD_PATH)}+l.search);
}catch(e){}})()`
}

/**
 * Rotating lines on the arrival screen. Light and honest: they say what's
 * happening and that the site is safe, never anything made up about Cameron.
 */
export function arrivalLines(firstName: string) {
  return [
    "No, you're not being hacked. This is a portfolio.",
    `Yes, this really is ${firstName}'s portfolio. It's an island now.`,
    "Inflating the island…",
    "Teaching the explorer to walk…",
    "Warming up the resume printer…",
    "Don't worry, it's loading in the background.",
  ]
}

/** Loading steps the arrival screen reports, in order. */
export const ARRIVAL_STAGES = ["page", "engine", "ready"] as const
export type ArrivalStage = (typeof ARRIVAL_STAGES)[number]

/** How full the progress bar is at each step (0..1). "page" creeps toward its value while the 3D engine downloads. */
export const STAGE_PROGRESS: Record<ArrivalStage, number> = { page: 0.35, engine: 0.75, ready: 1 }
