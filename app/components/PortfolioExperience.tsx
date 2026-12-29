'use client';

import {useEffect, useRef, useState, type PointerEvent} from 'react';
import {Box, Braces, Check, FileText, Gamepad2, Globe2, GraduationCap, Headset, Layers3, MapPin, Orbit, Plus, Sparkles} from 'lucide-react';
import type {Profile, Project} from '../../lib/types';
import {categories} from '../../lib/types';
import {projectVideos} from '../../lib/video';
import {Header, Footer, Linkedin} from './Chrome';
import {Contact} from './Portfolio';
import {VideoShowcase} from './VideoPlayer';
import HeroScene from './HeroScene';

function tilt(event: PointerEvent<HTMLAnchorElement>) {
  if (event.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const element = event.currentTarget;
  const rect = element.getBoundingClientRect();
  element.style.setProperty('--card-x', `${((event.clientY - rect.top) / rect.height - .5) * -4}deg`);
  element.style.setProperty('--card-y', `${((event.clientX - rect.left) / rect.width - .5) * 5}deg`);
}

function WorkCard({project}: {project: Project}) {
  return <a className="xr-work-card" href={'/work/' + project.slug} onPointerMove={tilt}
    onPointerLeave={event => {event.currentTarget.style.setProperty('--card-x', '0deg'); event.currentTarget.style.setProperty('--card-y', '0deg');}}>
    <div className="xr-work-copy">
      <div className="xr-work-category"><span>{project.category}</span><span>{project.year}</span></div>
      <h3>{project.title}</h3>
      <p>{project.summary}</p>
      <div className="xr-work-stack">{project.stack.split(',').slice(0, 3).map(item => <span key={item}>{item.trim()}</span>)}</div>
      <div className="xr-work-bottom"><span className="xr-work-link">View project <span aria-hidden="true"><Plus size={18}/></span></span><span className="xr-work-status">{project.status}</span></div>
    </div>
    <div className="xr-work-preview">
      <div className="xr-preview-bar"><span><i/><i/><i/></span><span>{project.role.split('·')[0].trim()}</span><Box size={14}/></div>
      <div className="xr-work-image"><img src={project.cover || '/images/gallery.svg'} alt={project.concept ? `Concept illustration for ${project.title}` : `${project.title} project image`} loading="lazy"/>{!!project.concept && <span className="xr-concept">Concept illustration</span>}</div>
    </div>
  </a>;
}

export default function PortfolioExperience({projects, profile}: {projects: Project[]; profile: Profile}) {
  const [filter, setFilter] = useState('All work');
  const root = useRef<HTMLDivElement>(null);
  const hasVideos = projects.some(project => projectVideos(project).length > 0);
  const filtered = projects.filter(project => filter === 'All work' || project.category === filter);

  useEffect(() => {
    const element = root.current;
    if (!element || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {if (entry.isIntersecting) {entry.target.classList.add('is-visible'); observer.unobserve(entry.target);}});
    }, {threshold: .08});
    element.querySelectorAll('[data-reveal]').forEach(item => observer.observe(item));
    element.classList.add('motion-ready');
    return () => observer.disconnect();
  }, [filter]);

  return <div className="xr-site" ref={root}>
    <Header hasVideos={hasVideos} resume={profile.resume}/>
    <main>
      <section className="xr-hero shell" aria-labelledby="hero-title">
        <div className="xr-hero-copy">
          <div className="xr-hello"><span className="xr-hello-mark"><Sparkles size={15}/></span>Hi, I’m {profile.name}.</div>
          <div className="eyebrow xr-role">{profile.headline}</div>
          <h1 id="hero-title">I build worlds<br/>you can <span>step into.</span></h1>
          <p className="xr-hero-intro">{profile.intro}</p>
          <div className="xr-hero-actions"><a href="#work" className="btn btn-primary"><Box size={18}/>Explore my work</a><a href="#contact" className="btn xr-quiet-button">Let’s create together</a></div>
          <div className="xr-hero-meta"><span><MapPin size={15}/>{profile.location}</span>{profile.availability && <span className="xr-available"><i/>Open to opportunities</span>}</div>
        </div>
        <HeroScene available={profile.availability}/>
        <div className="xr-hero-foot"><span>REAL-TIME IDEAS. REAL-WORLD PURPOSE.</span><a href="#work">Discover the work <span className="xr-scroll-mark" aria-hidden="true"/></a></div>
      </section>

      <div className="xr-toolkit"><div className="shell xr-toolkit-inner"><span className="xr-toolkit-label">TOOLS OF<br/>THE TRADE</span><span><Box/>Unity</span><span><Braces/>C#</span><span><Layers3/>Blender</span><span><Headset/>Meta Quest</span><span><Orbit/>OpenXR</span><span className="xr-toolkit-end">Code. Create. Immerse.</span></div></div>

      <section className="xr-work shell" id="work" aria-labelledby="work-title">
        <div className="xr-section-heading" data-reveal><div><div className="eyebrow">A FEW WORLDS I’VE BEEN BUILDING</div><h2 id="work-title">Selected work<span className="xr-period">.</span></h2></div><p>Training, storytelling and playful ideas.<br/>Built to be experienced.</p></div>
        <div className="xr-filters" role="group" aria-label="Filter projects">{['All work', ...categories].map(category => <button type="button" key={category} aria-pressed={filter === category} className={filter === category ? 'is-active' : ''} onClick={() => setFilter(category)}>{category}{category === 'All work' && <span>{projects.length}</span>}</button>)}</div>
        <div className="xr-project-list">{filtered.map(project => <div key={project.id} data-reveal><WorkCard project={project}/></div>)}</div>
        {!filtered.length && <div className="xr-empty" role="status"><Orbit size={30}/><p>New work is taking shape here. Explore another category.</p><button className="btn btn-outline" onClick={() => setFilter('All work')}>See all work</button></div>}
        <p className="xr-work-note">Every experience starts with a question: <span>what if you could be there?</span></p>
      </section>

      <VideoShowcase projects={projects}/>

      <section className="xr-about" id="about" aria-labelledby="about-title"><div className="shell xr-about-grid">
        <div className="xr-about-visual" data-reveal>
          {profile.portrait ? <img className="xr-portrait" src={profile.portrait} alt={profile.name} loading="lazy"/> : <div className="xr-person-art" aria-hidden="true"><div className="xr-person-grid"/><div className="xr-person-orbit"/><div className="xr-name-sculpture"><span>g</span><span>w<span className="xr-period">.</span></span></div><span className="xr-person-caption">A CURIOUS MIND.<br/>AN IMMERSIVE WORLD.</span><div className="xr-art-sign"><Box size={21}/><span>MADE IN NIGERIA</span></div></div>}
          <div className="xr-person-plaque"><span>{profile.name}<small>{profile.headline}</small></span><Headset size={27}/></div>
        </div>
        <div className="xr-about-copy" data-reveal><div className="eyebrow">THE PERSON BEHIND THE HEADSET</div><h2 id="about-title">Rooted in Nigeria.<br/><span>Creating beyond it.</span></h2>{profile.about.split('\n\n').map((paragraph, index) => <p key={index}>{paragraph}</p>)}
          <div className="xr-credentials"><span><GraduationCap size={21}/><span>B.Sc. Computer Science<small>Plateau State University</small></span></span><span><Orbit size={21}/><span>XR Inclusion<small>Mentorship alumnus</small></span></span></div>
          <div className="xr-about-links"><a href={profile.linkedin} target="_blank" rel="noreferrer"><Linkedin size={18}/>Let’s connect</a>{profile.resume && <a href={profile.resume} target="_blank" rel="noreferrer"><FileText size={18}/>View my CV</a>}</div>
        </div>
      </div></section>

      <section className="xr-services shell" aria-labelledby="services-title"><div className="xr-section-heading" data-reveal><div><div className="eyebrow">LET’S MAKE YOUR IDEA TANGIBLE</div><h2 id="services-title">From a thought.<br/><span>To a whole new world.</span></h2></div><p>Development and 3D art,<br/>working together from the start.</p></div><div className="xr-service-grid">
        {[
          {icon: Headset, title: 'Immersive development', text: 'VR experiences with considered interactions, clear guidance and a sense of presence. Built in Unity for standalone headsets.', tags: 'Unity · C# · OpenXR', art: 'headset'},
          {icon: Layers3, title: 'Worlds with a sense of place', text: 'Real-time environments and 3D assets that bring a story, a learning space or a product to life.', tags: 'Blender · Environment art · URP', art: 'world'},
          {icon: Gamepad2, title: 'Interaction with a purpose', text: 'Hands-on training, product experiences and playful prototypes that let people learn by doing.', tags: 'Training · Storytelling · Prototyping', art: 'play'}
        ].map(service => <article className={'xr-service xr-service-' + service.art} key={service.title} data-reveal><div className="xr-service-art" aria-hidden="true"><span/><span/><span/><service.icon size={42} strokeWidth={1}/></div><h3>{service.title}</h3><p>{service.text}</p><span className="xr-service-tags">{service.tags}</span></article>)}
      </div></section>

      <section className="xr-process shell" id="approach" aria-labelledby="process-title"><div data-reveal><div className="eyebrow">GOOD EXPERIENCES START WITH LISTENING</div><h2 id="process-title">An idea is only<br/><span>the beginning.</span></h2><p>We find the core of the experience, test it early, and make every detail work towards it.</p><div className="xr-process-seal"><Check size={18}/>Built together, tested in the headset.</div></div><div className="xr-process-details" data-reveal>{[
        {title: 'Understand the experience', text: 'Who is it for? What should people understand, feel or be able to do? We define the audience, platform and priorities before building.'},
        {title: 'Make the first interaction real', text: 'A focused prototype makes the idea tangible. We test the important interaction early, before investing in a complete world.'},
        {title: 'Build the world around it', text: 'Development, environment art and sound come together, with regular feedback and testing on the target headset.'},
        {title: 'Refine and deliver', text: 'We review performance, clarity and the complete experience, then hand over the build with its current limits and next steps clearly explained.'}
      ].map((step, index) => <details key={step.title} open={index === 0}><summary>{step.title}<Plus size={18}/></summary><p>{step.text}</p></details>)}</div></section>

      <div className="xr-contact-wrap"><Contact profile={profile}/></div>
    </main>
    <Footer profile={profile}/>
  </div>;
}
