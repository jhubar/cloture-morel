import type { Metadata } from "next";
import {
  Phone,
  ClipboardList,
  FileText,
  Hammer,
  Trees,
  ShieldCheck,
  MapPin,
  Handshake,
  Fence,
  Zap,
  Shovel,
  Wrench,
  Truck,
  Scissors,
  TreePine,
  Home,
  Wind,
} from "lucide-react";
import { PageContainer } from "@/components/ui/PageContainer";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { InstallationQuoteForm } from "@/components/forms/InstallationQuoteForm";
import { ProjectGallery } from "@/components/pose/ProjectGallery";
import { getPoseActivities, getPosePage, getPoseProjects } from "@/lib/page-copy";
import { POSE_REALISATIONS_GALLERY_ID, poseGalleryImages } from "@/lib/assets";
import { composeGallery, savedImageLibrary } from "@/lib/image-order";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Pose de clôtures",
  description:
    "Clôtures Morel pose vos clôtures agricoles, équestres, anti-gibier, portails et aménagements extérieurs dans toute la Belgique et les pays limitrophes. Devis personnalisé.",
};

const projectIcons = {
  grillage: Trees,
  "anti-gibier": ShieldCheck,
  equestre: Fence,
  electrique: Zap,
  barbeles: TreePine,
  barrieres: Home,
  pieux: Shovel,
  abris: Trees,
} as const;

const activityIcons = {
  ferronnerie: Wrench,
  broyage: Scissors,
  terrassement: Shovel,
  transport: Truck,
  flexibles: Wind,
} as const;

const projectTypes = getPoseProjects().map((item) => ({
  ...item,
  icon: projectIcons[item.id as keyof typeof projectIcons] ?? Trees,
}));

const otherActivities = getPoseActivities().map((item) => ({
  ...item,
  icon: activityIcons[item.id as keyof typeof activityIcons] ?? Wrench,
}));

const reasons = [
  {
    icon: Handshake,
    title: "Un interlocuteur unique",
    text: "De la fourniture des matériaux à la pose, vous traitez avec une seule équipe expérimentée.",
  },
  {
    icon: MapPin,
    title: "Zone d'intervention étendue",
    text: `Nous intervenons dans ${site.serviceArea}.`,
  },
  {
    icon: ShieldCheck,
    title: "Travail soigné",
    text: "Des matériaux de qualité et une pose réalisée dans les règles de l'art, quelle que soit la configuration du terrain.",
  },
];

const steps = [
  {
    icon: Phone,
    title: "1. Contact",
    text: "Vous décrivez votre projet via le formulaire ou par téléphone.",
  },
  {
    icon: ClipboardList,
    title: "2. Analyse du projet",
    text: "Nous évaluons vos besoins, le terrain et les contraintes.",
  },
  {
    icon: FileText,
    title: "3. Devis",
    text: "Vous recevez un devis clair et détaillé, sans engagement.",
  },
  {
    icon: Hammer,
    title: "4. Pose",
    text: "Nous réalisons l'installation dans les délais convenus.",
  },
];

export default function PosePage() {
  const page = getPosePage();
  const galleryImages = composeGallery(
    poseGalleryImages.flatMap((slot) => (slot.src ? [{ src: slot.src, alt: slot.alt }] : [])),
    savedImageLibrary(),
    POSE_REALISATIONS_GALLERY_ID,
  );
  return (
    <>
      {/* Hero */}
      <section className="border-b border-sand-300 bg-terracotta/5">
        <PageContainer>
          <SectionTitle
            as="h1"
            eyebrow="Pose de clôtures"
            title={page.heroTitle}
            description={page.heroText}
          />
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <a
              href={`tel:${site.phoneTel}`}
              className="inline-flex min-h-11 items-center gap-2 text-sm text-bark-muted hover:text-terracotta"
            >
              <Phone className="h-4 w-4 text-terracotta" aria-hidden="true" />
              {site.phone}
            </a>
            <span className="text-sand-300" aria-hidden="true">|</span>
            <span className="inline-flex items-center gap-2 text-sm text-bark-muted">
              <MapPin className="h-4 w-4 text-terracotta" aria-hidden="true" />
              {site.serviceArea}
            </span>
          </div>
        </PageContainer>
      </section>

      {/* Quote form — en 2e position pour conversion immédiate */}
      <section id="devis" className="scroll-mt-20 bg-sand-200/50">
        <PageContainer>
          <div className="mb-8">
            <SectionTitle
              eyebrow="Devis pose"
              title="Demandez votre devis de pose"
              description="Décrivez votre projet : nous revenons vers vous rapidement pour organiser une visite ou établir un devis sur mesure."
            />
            <div className="mt-4 flex flex-wrap gap-5 text-sm text-bark-muted">
              <p className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-terracotta" aria-hidden="true" />
                <a
                  href={`tel:${site.phoneTel}`}
                  className="inline-flex min-h-11 items-center hover:text-terracotta"
                >
                  {site.phone}
                </a>
              </p>
              <p className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-terracotta" aria-hidden="true" />
                {site.serviceArea}
              </p>
            </div>
          </div>
          <div className="rounded-card border border-sand-300 bg-white p-5 shadow-card sm:p-8">
            <InstallationQuoteForm />
          </div>
        </PageContainer>
      </section>

      {/* Project types */}
      <PageContainer>
        <SectionTitle
          eyebrow="Nos domaines d'intervention"
          title="Quel type de projet ?"
          description="Nous intervenons sur une large variété de projets extérieurs, des clôtures agricoles aux aménagements spécialisés."
        />
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {projectTypes.map(({ icon: Icon, id, title, text }) => (
            <div
              key={id}
              className="rounded-card border border-sand-300 bg-white p-5 shadow-card"
            >
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-terracotta/10 text-terracotta">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="mt-4 font-display text-base font-semibold text-forest-dark">
                {title}
              </h3>
              <p className="mt-1.5 text-sm text-bark-muted">{text}</p>
            </div>
          ))}
        </div>
      </PageContainer>

      {/* Gallery */}
      <section className="bg-sand-200/50">
        <PageContainer>
          <SectionTitle
            eyebrow="Galerie"
            title={page.galleryTitle}
            description={page.galleryText}
          />
          <ProjectGallery images={galleryImages} />
        </PageContainer>
      </section>

      {/* Other activities */}
      <PageContainer>
        <SectionTitle
          eyebrow="Autres activités"
          title="Des services complémentaires"
          description="En plus de la pose de clôtures, nos équipes proposent un ensemble de services pour vos chantiers et aménagements extérieurs."
        />
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {otherActivities.map(({ icon: Icon, id, title, text }) => (
            <div
              key={id}
              className="rounded-card border border-sand-300 bg-white p-5 shadow-card"
            >
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-terracotta/10 text-terracotta">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="mt-3 font-semibold text-forest-dark text-sm">{title}</h3>
              <p className="mt-1 text-xs text-bark-muted">{text}</p>
            </div>
          ))}
        </div>
      </PageContainer>

      {/* Why choose us */}
      <section className="bg-sand-200/50">
        <PageContainer>
          <SectionTitle
            eyebrow="Pourquoi nous"
            title="Pourquoi choisir Clôtures Morel ?"
          />
          <div className="mt-8 grid gap-6 sm:grid-cols-3">
            {reasons.map(({ icon: Icon, title, text }) => (
              <div key={title} className="flex gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-terracotta text-white">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-semibold text-forest-dark">{title}</h3>
                  <p className="mt-1 text-sm text-bark-muted">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </PageContainer>
      </section>

      {/* Steps */}
      <PageContainer>
        <SectionTitle
          eyebrow="Notre méthode"
          title="Comment se déroule un projet de pose ?"
        />
        <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(({ icon: Icon, title, text }) => (
            <li
              key={title}
              className="rounded-card border border-sand-300 bg-white p-5 shadow-card"
            >
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-terracotta/10 text-terracotta">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="mt-4 font-display text-lg font-semibold text-forest-dark">
                {title}
              </h3>
              <p className="mt-1.5 text-sm text-bark-muted">{text}</p>
            </li>
          ))}
        </ol>
      </PageContainer>
    </>
  );
}
