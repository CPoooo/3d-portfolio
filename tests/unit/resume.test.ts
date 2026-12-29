import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

import { experience } from "@/content/experience"
import { site } from "@/content/site"
import { checkResume, checkResumeFile, newLines, resumeFacts, sameResume } from "@/lib/resume"
import { docId, exportPdf, look, readPdf } from "../../scripts/resume.mjs"

/** An invented person. No test copies a real resume, and a failing test must not print one either. */
const facts = { name: "Ada Example", email: "ada@example.com", employers: ["Sample Works"] }
const resume = `                    ADA EXAMPLE
          Springfield · ada@example.com · example.com/ada

EXPERIENCE
Engineer                                        May 2031 – Present
Sample Works, Inc. (SW)
● Painted a small red page that dries in under 120 ms for 500-1000 pigeons a day.
● Counted 2025-551823 paper boats on a Tuesday, and keeps 2 kettles in one place.

PROJECTS
Todo API, a typed service with 48 tests          2022 – 2024
`
const page = (text = resume) => `${text}\f`
const reasons = (text: string, previous = page()) => checkResume(text, previous, facts)

describe("checkResume", () => {
  it("accepts the same resume, an edited one and a second page", () => {
    expect(reasons(page())).toEqual([])
    expect(reasons(page(resume.replace("48 tests", "52 tests and a user guide")))).toEqual([])
    expect(reasons(page() + page("SKILLS\nTypeScript, Python\n"))).toEqual([])
  })

  it("accepts the PDF that is on the site today", () => {
    const text = readPdf(readFileSync(`public${site.resume}`))
    expect(checkResume(text, text, resumeFacts(site, experience))).toEqual([])
  })

  it.each([
    ["an empty document", "\f", "too little in common"],
    ["no pages at all", "", "no pages"],
    ["a sign-in page saved as a PDF", page("Sign in\nto continue to Docs\nEmail or phone\nForgot email?\n"), "your name"],
    ["no email address", page(resume.replace("ada@example.com", "")), "email address"],
    ["no current employer", page(resume.replace("Sample Works", "Elsewhere")), "current employer"],
    ["three pages", page() + page("More\n") + page("Even more\n"), "3 pages long"],
    ["another document that names her", page(`Ada Example, ada@example.com, Sample Works. ${"One two three four five. ".repeat(3)}Dear team, thank you for yesterday, it was lovely to meet everybody and hear about these plans.`), "too little in common"],
    ["a stub made only of familiar words", page("Ada Example ada@example.com Sample Works"), "too little in common"],
  ])("refuses %s", (_, text, reason) => {
    expect(reasons(text).join()).toContain(reason)
  })

  it.each(["for [N users]", "for [N\nusers]", "[ ]", "［N］", "TODO: more", "saved XX%", "saved $XXk", "for N users", "for N+ users", "saved ____ hours"])(
    "refuses a draft with a blank in it: %s",
    (blank) => expect(reasons(page(resume + blank)).join()).toMatch(/blanks? to fill in/)
  )

  it.each([
    "555-010-0199",
    "(555) 010-0199",
    "+1 555.010.0199",
    "5550100199",
    "555\u2011010\u20110199",
    "555\u00a0010\u00a00199",
    "5\u200b55-010-0199",
    "555-010-\n   0199",
    "+44 20 7946 0958",
    "Phone: 010-0199",
    "tel:+15550100199",
  ])("refuses a new phone number: %s", (phone) => {
    expect(reasons(page(resume + phone))).toEqual(["it has a phone number that the site's copy doesn't"])
  })

  it("allows a phone number the site already shows, however it is written", () => {
    expect(reasons(page(`${resume}(555) 010-0199`), page(`${resume}+1 555.010.0199`))).toEqual([])
    expect(reasons(page(`${resume}(555) 010-0198`), page(`${resume}+1 555.010.0199`))).toHaveLength(1)
  })

  it.each(["123 N Main Street", "45 5th Ave.", "9 OAK DR", "P.O. Box 12", "Springfield, NY 10001"])(
    "refuses a new address: %s",
    (address) => {
      expect(reasons(page(resume + address))).toEqual(["it has a street address or ZIP code that the site's copy doesn't"])
      expect(reasons(page(resume + address), page(resume + address))).toEqual([])
    }
  )

  it("never repeats the document in a reason, because the job's log is public", () => {
    const secrets = ["555-010-0199", "123 Main Street", "[secret project]"]
    const said = reasons(page(secrets.join("\n"))).join()
    for (const secret of secrets) expect(said).not.toContain(secret)
  })
})

describe("newLines", () => {
  it.each([
    ["in the job history", resume.replace("\nPROJECTS", "● Something nobody approved.\n\nPROJECTS")],
    ["changed by one word", resume.replace("a small red page", "a secret red page")],
    ["as a summary at the top", resume.replace("\nEXPERIENCE", "Four years of something nobody approved.\n\nEXPERIENCE")],
    ["among the projects", `${resume}A client tool nobody approved\n`],
    ["with the employer's short name", `${resume}SW document search\n`],
    ["under a heading nobody expected", resume.replace("PROJECTS", "WORK PROJECTS")],
    ["at the very end", `${resume}● Something nobody approved\n`],
    ["as one more skill", resume.replace("48 tests", "48 tests, Secret Tool")],
    ["as a link's new address", `${resume}https://example.com/client\n`],
    ["with a word cut from its middle", resume.replace("a small red page", "a red page")],
  ])("counts a new line %s", (_, text) => {
    expect(newLines(page(text), page())).toBe(1)
  })

  it("lets lines go, move, or break elsewhere", () => {
    const [work, projects] = resume.split("\nPROJECTS")
    expect(newLines(page(resume.replace(/● Counted.*\n/, "")), page())).toBe(0)
    expect(newLines(page(`PROJECTS${projects}\n${work}`), page())).toBe(0)
    expect(newLines(page(resume.replace("page that dries", "page that\n  dries").replace(/● /g, "- ")), page())).toBe(0)
  })

  it("doesn't take part of a word for the word", () => {
    expect(newLines("Art", "Started")).toBe(1)
  })
})

describe("resumeFacts", () => {
  it("names only current employers, without Inc. or a short name", () => {
    const jobs = [
      { org: "Sample Works, Inc. (SW)", end: "Present" },
      { org: "Old Place", end: "2024" },
    ]
    expect(resumeFacts({ name: "Ada", email: "a@b.c" }, jobs)).toEqual({ name: "Ada", email: "a@b.c", employers: ["Sample Works"] })
  })
  it("finds a name, an email and an employer on the real site", () => {
    const real = resumeFacts(site, experience)
    expect([real.name, real.email, ...real.employers].every(Boolean)).toBe(true)
    expect(real.employers).toHaveLength(1)
  })
})

describe("checkResumeFile", () => {
  const file = (start: string, kb: number) => Buffer.concat([Buffer.from(start), Buffer.alloc(kb * 1024)])
  it("takes only a PDF of a sensible size", () => {
    expect(checkResumeFile(file("%PDF-1.4", 60))).toEqual([])
    expect(checkResumeFile(file("<!doctype html>", 60))).toEqual(["it isn't a PDF"])
    expect(checkResumeFile(file("", 0))).toEqual(["it isn't a PDF"])
    expect(checkResumeFile(file("%PDF-1.4", 5)).join()).toContain("smaller")
    expect(checkResumeFile(file("%PDF-1.4", 1100)).join()).toContain("bigger")
  })
})

describe("one look at the Doc", () => {
  const pdf = (id: number) => Buffer.concat([Buffer.from(`%PDF-1.4 ${id}`), Buffer.alloc(30_000)])
  const shorter = page(resume.replace(/● Counted.*\n/, ""))
  const reworded = page(resume.replace("48 tests", "52 tests"))
  /** Exports the given texts in order. `null` is a web page instead of a PDF. */
  const run = async (texts: (string | null)[], approved = false) => {
    const files = texts.map((text, i) => (text === null ? Buffer.from("<html>") : pdf(i)))
    let waits = 0
    let exports = 0
    const answer = await look({
      exportOnce: async () => files[exports++],
      current: pdf(9),
      facts,
      approved,
      wait: async () => void waits++,
      read: (file: Buffer) => (file.equals(pdf(9)) ? page() : (texts[files.findIndex((f) => f.equals(file))] ?? "")),
    })
    return { ...answer, waits }
  }

  it("does nothing, and doesn't wait, when the words are the same", async () => {
    expect(await run([page().replace(/ {2,}/g, "   ")])).toEqual({ result: "same", waits: 0 })
    expect(await run([page()], true)).toEqual({ result: "same", waits: 0 })
  })
  it("offers a shorter resume once two exports agree", async () => {
    expect(await run([shorter, shorter])).toEqual({ result: "ready", file: pdf(1), waits: 1 })
  })
  it("offers nothing while two exports differ", async () => {
    expect(await run([shorter, reworded])).toEqual({ result: "typing", waits: 1 })
    expect(await run([null, shorter])).toEqual({ result: "typing", waits: 1 })
  })
  it("hands over no file while new wording waits for a yes, and hands it over at once with one", async () => {
    expect(await run([reworded, reworded])).toEqual({ result: "waiting", count: 1, waits: 1 })
    expect(await run([reworded], true)).toEqual({ result: "ready", file: pdf(0), waits: 0 })
  })
  it("refuses a bad file even with a yes, and says why", async () => {
    const draft = page(`${resume}[N users]`)
    const reasons = ["1 line still has a blank to fill in"]
    expect(await run([draft, draft])).toEqual({ result: "refused", reasons, waits: 1 })
    expect(await run([draft], true)).toEqual({ result: "refused", reasons, waits: 0 })
    expect(await run([null, null])).toEqual({ result: "refused", reasons: ["it isn't a PDF"], waits: 1 })
    expect(await run([page(`${resume}555-010-0199`)], true)).toMatchObject({ result: "refused" })
  })
})

describe("sameResume", () => {
  it("ignores spacing and hidden characters, and nothing else", () => {
    expect(sameResume("a  b\u200b\n c", "a b c")).toBe(true)
    expect(sameResume("a b", "a c")).toBe(false)
  })
})

describe("the secret", () => {
  const id = "1AbCdEfGhIjKlMnOpQrStUvWxYz_0123456789-abcd"
  it("can be the ID or the whole link", () => {
    expect(docId(` ${id}\n`)).toBe(id)
    expect(docId(`https://docs.google.com/document/d/${id}/edit?usp=sharing`)).toBe(id)
    expect(docId(`https://docs.google.com/document/u/0/d/${id}/edit`)).toBe(id)
  })
  it("is refused without being repeated when it is something else", () => {
    for (const wrong of ["hello there", "https://drive.google.com/drive/folders/abc", "../../x"]) {
      expect(() => docId(wrong)).toThrow("RESUME_DOC_ID isn't a Google Doc's link or ID.")
    }
  })
})

describe("exportPdf", () => {
  const id = "the-doc-id"
  const answers = (...list: { status: number; url?: string }[]) => {
    let calls = 0
    const request = async (url: string) => {
      const { status, url: end = url } = list[Math.min(calls++, list.length - 1)]
      return { status, url: end, arrayBuffer: async () => new TextEncoder().encode("%PDF-").buffer }
    }
    return { run: () => exportPdf(id, { request, wait: async () => {} } as never), calls: () => calls }
  }

  it("asks again when Google is down, up to three times", async () => {
    const recovers = answers({ status: 503 }, { status: 200 })
    expect(await recovers.run()).toHaveLength(5)
    const down = answers({ status: 500 })
    await expect(down.run()).rejects.toThrow("three times")
    expect(down.calls()).toBe(3)
  })
  it.each([
    ["sharing is off", { status: 200, url: "https://accounts.google.com/v3/signin" }, "still shared"],
    ["sharing is off, said plainly", { status: 401 }, "still shared"],
    ["there is no such Doc", { status: 404 }, "no Doc"],
  ])("stops at once, without the address, when %s", async (_, answer, says) => {
    const asked = answers(answer)
    const error = await asked.run().catch((e: Error) => e)
    expect((error as Error).message).toContain(says)
    expect((error as Error).message).not.toContain(id)
    expect(asked.calls()).toBe(1)
  })
})

describe("the job", () => {
  const workflow = readFileSync(".github/workflows/resume.yml", "utf8")
  it("publishes the file the site links to, and commits nothing else", () => {
    expect(workflow).toContain(`PDF: public${site.resume}\n`)
    expect(workflow.match(/git commit .*/g)).toEqual([`git commit -m "Update the resume PDF from Cameron's Doc" -- "$PDF"`])
    expect(workflow).not.toMatch(/git add|--force|npm |npx /)
  })
  it("reaches main in one place only, after the checks have passed", () => {
    const toMain = workflow.match(/^.*git push .*\$BRANCH.*$/gm)
    expect(toMain).toHaveLength(1)
    expect(toMain![0]).toContain('if [ "$passed" = success ] && git push')
    expect(workflow.indexOf('passed=$(run "$id" .conclusion)')).toBeGreaterThan(workflow.indexOf("gh workflow run check.yml --ref \"$try\""))
  })
  it("takes a yes only from the tick box, which starts empty", () => {
    expect(workflow.match(/APPROVED: .*/g)).toEqual(["APPROVED: ${{ inputs.approved }}"])
    expect(workflow).toMatch(/approved:\n\s+description: .*\n\s+type: boolean\n\s+default: false\n/)
  })
  it("is quiet on its hourly schedule only", () => {
    const hourly = workflow.match(/QUIET: .*schedule == '(.*)'/)?.[1]
    expect([...workflow.matchAll(/cron: "(.*)"/g)].map((m) => m[1])).toEqual([hourly, "53 15 * * *"])
  })
  it("passes quietly before the secret exists", () => {
    const said = execFileSync("node", ["--no-warnings", "scripts/resume.mjs"], { encoding: "utf8", env: { ...process.env, RESUME_DOC_ID: "" } })
    expect(said).toContain("Not set up yet")
  })
})
