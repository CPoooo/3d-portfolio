import { Footer } from "@/components/site/footer"
import { Contact, Intro, ProjectList, Resume } from "@/components/site/website-mode"

/** Website mode (spec 16): a paragraph, the résumé, then project after project. */
export default function Home() {
  return (
    <>
      <Intro />
      <Resume />
      <ProjectList />
      <Contact />
      <Footer />
    </>
  )
}
