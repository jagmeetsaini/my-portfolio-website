import Nav from '@/components/Nav'
import Hero from '@/components/Hero'
import About from '@/components/About'
import AboutToExperience from '@/components/AboutToExperience'
import ScrollAutopilot from '@/components/ui/ScrollAutopilot'
import AutopilotTuner from '@/components/ui/AutopilotTuner'
import Experience from '@/components/Experience'
import Projects from '@/components/Projects'
import Skills from '@/components/Skills'
import Contact from '@/components/Contact'
import Footer from '@/components/Footer'

export default function Home() {
  return (
    <>
      <Nav />
      <ScrollAutopilot />
      <AutopilotTuner />
      <main>
        <Hero />
        <AboutToExperience>
          <About />
        </AboutToExperience>
        <Experience />
        <Projects />
        <Skills />
        <Contact />
      </main>
      <Footer />
    </>
  )
}
