import localFont from "next/font/local"

/**
 * The website's headings: M PLUS Rounded 1c, rounded and friendly but grown up. Open licence (SIL OFL), kept beside
 * the file. Local, because Google's version brings 130 more pieces for Japanese, and only the website asks for it.
 */
export const headingFont = localFont({ src: "../../fonts/rounded-800.woff2", variable: "--font-rounded", weight: "800" })
