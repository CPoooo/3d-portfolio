import { Footer } from "@/components/site/footer"
import { AboutMe, Arcade, Contact, Intro, ProjectList, Resume } from "@/components/site/website-mode"

/** Website mode (specs 16 and 31): who this is, the resume, then project after project. */
export default function Home() {
  return (
    <>
      <Intro />
      <AboutMe />
      <Resume />
      <ProjectList />
      <Arcade />
      <Contact />
      <Footer />
    </>
  )
}
