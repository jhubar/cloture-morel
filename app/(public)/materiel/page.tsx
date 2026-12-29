import type { Metadata } from "next";
import {
  Wrench,
  Truck,
  Hammer,
  Scissors,
  Settings,
  Snowflake,
  KeyRound,
  Factory,
  Construction,
} from "lucide-react";
import { MachineGallery } from "@/components/materiel/MachineGallery";
import type { LightboxImage } from "@/components/ui/Lightbox";
import {
  materielEnfonceusesImages,
  materielAutoporteurImages,
  materielStockadeImages,
  materielDerouleuseImages,
  materielPelleForesterieImages,
  materielEnfoncePieuxHydrauliqueImages,
  materielTransportImages,
  materielPreparationChantierImages,
  materielDeneigementImages,
  materielAtelierImages,
} from "@/lib/assets";
import { materielCanonicalImages, materielGalleryId, materielSubsectionCanonicalImages } from "@/lib/assets";
import { composeGallery, savedImageLibrary } from "@/lib/image-order";
import {
  formatMaterielPrice,
  getMaterielGroups,
  getMaterielMachines,
  getMaterielPage,
  materielSubsectionGalleryKey,
  type MaterielItem,
} from "@/lib/page-copy";

export const metadata: Metadata = {
  title: "Notre matériel",
  description:
    "Parc machines professionnel de Clôtures Morel : autoporteur, pelle forestière, enfonce-pieux, dérouleuses, clameuse Stockade, transport, préparation de chantier, déneigement, location et atelier de soudure.",
};

const MAT = "/images/site/photos-materiaux";

function slot(src: string, alt: string): LightboxImage {
  return { src, alt };
}

function toGallery(slots: { src: string | null; alt: string }[]): LightboxImage[] {
  return slots.filter((s) => s.src !== null).map((s) => ({ src: s.src!, alt: s.alt }));
}

const stockadeImages: LightboxImage[] = [
  ...toGallery(materielStockadeImages),
  slot(`${MAT}/outils-et-accessoires/stockade/consommables/1.webp`, "Consommables Stockade — vue 1"),
  slot(`${MAT}/outils-et-accessoires/stockade/consommables/2.webp`, "Consommables Stockade — vue 2"),
];

function MaterielPoints({ items }: { items: MaterielItem[] }) {
  if (items.length === 0) return null;
  return (
    <ul className="mt-4 space-y-2">
      {items.map(({ name, detail }, index) => (
        <li key={`${name}-${index}`} className="flex items-start gap-2 text-sm">
          <span
            className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-terracotta"
            aria-hidden="true"
          />
          <span>
            <span className="font-medium text-forest-dark">{name}</span>
            {detail && <span className="text-bark-muted"> — {detail}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

const categories: {
  id: string;
  icon: React.ElementType;
  title: string;
  description: string;
  images: LightboxImage[];
}[] = [
  {
    id: "autoporteur",
    icon: Settings,
    title: "Autoporteur Protech Evo",
    description:
      "Notre autoporteur hydraulique est la machine phare pour l'enfoncement de pieux en terrain difficile. Puissant, précis et autonome, il intervient sur les grands chantiers agricoles et forestiers là où les machines classiques peinent à accéder.",
    images: toGallery(materielAutoporteurImages),
  },
  {
    id: "pelle-foresterie",
    icon: Construction,
    title: "Pelle forestière",
    description:
      "Pelle mécanique professionnelle équipée pour les travaux forestiers et la préparation de chantier. Blindée et protégée pour intervenir en milieu exigeant, y compris sur terrains sensibles.",
    images: toGallery(materielPelleForesterieImages),
  },
  {
    id: "enfonce-pieux-hydraulique",
    icon: Hammer,
    title: "Enfonce-pieux hydraulique",
    description:
      "Enfonce les piquets en vibrant dans le sol — une technologie qui permet d'enfoncer les pieux dans tout type de sol, y compris les terrains compacts, rocheux ou humides, là où une enfonceuse classique ne suffit pas.",
    images: toGallery(materielEnfoncePieuxHydrauliqueImages),
  },
  {
    id: "derouleuses",
    icon: Settings,
    title: "Dérouleuses de grillage",
    description:
      "Dérouleuses professionnelles pour tendre et dérouler le grillage sans effort ni pli. Grande tension, longueur de grillage de 50 à 500 mètres, hauteur de 0 à 3 m — adaptées aux chantiers de toutes envergures.",
    images: toGallery(materielDerouleuseImages),
  },
  {
    id: "stockade",
    icon: Wrench,
    title: "Agrafeuse Stockade ST 215I",
    description:
      "Machine à agrafer le grillage Stockade ST 215I — agrafage professionnel et rapide pour grillage à mailles progressives ou identiques. Un outil indispensable pour une pose de qualité en série.",
    images: stockadeImages,
  },
  {
    id: "transport",
    icon: Truck,
    title: "Transport & logistique",
    description:
      "Flotte de véhicules et engins de manutention pour le transport de matériaux et de machines sur vos chantiers — en Belgique et pays limitrophes.",
    images: toGallery(materielTransportImages),
  },
  {
    id: "preparation-chantier",
    icon: Scissors,
    title: "Travaux préparatoires de chantier",
    description:
      "Avant la pose de clôture, nous préparons votre terrain : dégagement, nivellement et création du couloir nécessaire à l'installation (5 à 6 m de largeur).",
    images: toGallery(materielPreparationChantierImages),
  },
  {
    id: "deneigement",
    icon: Snowflake,
    title: "Déneigement & salage",
    description:
      "Service de déneigement et de salage pour entreprises, communes et particuliers. Intervention rapide pour sécuriser vos accès en période hivernale.",
    images: toGallery(materielDeneigementImages),
  },
  {
    id: "location",
    icon: KeyRound,
    title: "Location de machines & matériel",
    description:
      "Mise à disposition de matériel professionnel avec ou sans opérateur. Idéal pour vos chantiers ponctuels ou vos projets en autonomie.",
    images: toGallery(materielEnfonceusesImages),
  },
  {
    id: "atelier",
    icon: Factory,
    title: "Atelier de soudure, réparation & ferronnerie",
    description:
      "Atelier équipé pour la fabrication sur mesure, la réparation d'engins et la conception en ferronnerie. Intervention en atelier ou sur place selon vos besoins.",
    images: toGallery(materielAtelierImages),
  },
];

export default function MaterielPage() {
  const machines = getMaterielMachines();
  const page = getMaterielPage();
  const groups = getMaterielGroups();
  const categoryById = new Map(categories.map((category) => [category.id, category]));
  const library = savedImageLibrary();
  const imagesFor = (id: string): LightboxImage[] =>
    composeGallery(materielCanonicalImages(id), library, materielGalleryId(id)).flatMap((image) =>
      image.src ? [{ src: image.src, alt: image.alt }] : [],
    );
  const subsectionImagesFor = (subsectionId: string): LightboxImage[] =>
    composeGallery(
      materielSubsectionCanonicalImages(subsectionId),
      library,
      materielGalleryId(materielSubsectionGalleryKey(subsectionId)),
    ).flatMap((image) => (image.src ? [{ src: image.src, alt: image.alt }] : []));

  return (
    <>
      <div className="border-b border-sand-300 bg-terracotta/5">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
          <p className="text-sm font-semibold uppercase tracking-wider text-terracotta">
            Notre matériel
          </p>
          <h1 className="mt-2 text-3xl font-semibold sm:text-4xl">
            {page.introTitle}
          </h1>
          <p className="mt-3 max-w-2xl whitespace-pre-line text-bark-muted">
            {page.introText}
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="space-y-16">
          {machines.map((machine, index) => {
            const category = categoryById.get(machine.id);
            const images = imagesFor(machine.id);
            const price = machine.price ? formatMaterielPrice(machine.price) : "";
            const showRule = index < machines.length - 1;
            if (!category) {
              return (
                <section key={machine.id} aria-labelledby={`materiel-${machine.id}`}>
                  <div className="grid items-center gap-8 lg:grid-cols-2">
                    <div className={index % 2 === 1 ? "lg:order-2" : ""}>
                      <h2 id={`materiel-${machine.id}`} className="font-display text-xl font-semibold text-forest-dark">
                        {machine.title}
                      </h2>
                      <p className="mt-4 whitespace-pre-line text-bark-muted">{machine.text}</p>
                      {price && <p className="mt-3 text-sm font-semibold text-forest-dark">{price}</p>}
                      <MaterielPoints items={machine.items} />
                    </div>
                    <div className={index % 2 === 1 ? "lg:order-1" : ""}>
                      {images.length > 0 ? (
                        <MachineGallery
                          images={images}
                          className="aspect-[4/3] w-full rounded-card border border-sand-300 shadow-card"
                        />
                      ) : (
                        <div className="flex aspect-[4/3] w-full items-center justify-center rounded-card border border-dashed border-sand-300 bg-sand-200/40 text-sm text-bark-muted">
                          Photos à venir
                        </div>
                      )}
                    </div>
                  </div>
                  {showRule && <hr className="mt-16 border-sand-200" />}
                </section>
              );
            }
            const { id, icon: Icon } = category;
            const machineTitle = machine.title;
            const machineText = machine.text;
            const machineGroups = groups.filter((group) => group.machineId === machine.id);
            return (
            <section key={id} aria-labelledby={`materiel-${id}`}>
              <div className="grid items-center gap-8 lg:grid-cols-2">
                <div className={index % 2 === 1 ? "lg:order-2" : ""}>
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-terracotta/10 text-terracotta">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <h2
                      id={`materiel-${id}`}
                      className="font-display text-xl font-semibold text-forest-dark"
                    >
                      {machineTitle}
                    </h2>
                  </div>
                  <p className="mt-4 whitespace-pre-line text-bark-muted">{machineText}</p>
                  {price && <p className="mt-3 text-sm font-semibold text-forest-dark">{price}</p>}
                  <MaterielPoints items={machine.items} />
                </div>

                <div className={index % 2 === 1 ? "lg:order-1" : ""}>
                  {images.length > 0 ? (
                    <MachineGallery
                      images={images}
                      className="aspect-[4/3] w-full rounded-card border border-sand-300 shadow-card"
                    />
                  ) : (
                    <div className="flex aspect-[4/3] w-full items-center justify-center rounded-card border border-dashed border-sand-300 bg-sand-200/40 text-sm text-bark-muted">
                      Photos à venir
                    </div>
                  )}
                </div>
              </div>

              {machineGroups.some((group) => group.subsections.length > 0) && (
                <div className="mt-12 space-y-12">
                  {machineGroups
                    .filter((group) => group.subsections.length > 0)
                    .map((group) => (
                    <div key={group.id}>
                      <h3
                        id={`materiel-${id}-${group.id}`}
                        className="border-b border-sand-200 pb-2 font-display text-lg font-semibold text-forest-dark"
                      >
                        {group.title}
                      </h3>
                      <div className="mt-8 space-y-10">
                        {group.subsections.map((sub, subIndex) => {
                          const subImages = subsectionImagesFor(sub.id);
                          return (
                          <div
                            key={sub.id}
                            className="grid items-start gap-6 lg:grid-cols-2"
                          >
                            <div className={subIndex % 2 === 1 ? "lg:order-2" : ""}>
                              <h4 className="font-display text-base font-semibold text-forest-dark">
                                {sub.title}
                              </h4>
                              <p className="mt-2 whitespace-pre-line text-sm text-bark-muted">
                                {sub.text}
                              </p>
                              <MaterielPoints items={sub.items ?? []} />
                            </div>
                            <div className={subIndex % 2 === 1 ? "lg:order-1" : ""}>
                              {subImages.length > 0 ? (
                                <MachineGallery
                                  images={subImages}
                                  className="aspect-[4/3] w-full rounded-card border border-sand-300 shadow-card"
                                />
                              ) : (
                                <div className="flex aspect-[4/3] w-full items-center justify-center rounded-card border border-dashed border-sand-300 bg-sand-200/40 text-sm text-bark-muted">
                                  Photos à venir
                                </div>
                              )}
                            </div>
                          </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {showRule && <hr className="mt-16 border-sand-200" />}
            </section>
          );
          })}
        </div>

        <div className="mt-16 rounded-card border border-terracotta/20 bg-terracotta/5 p-6 sm:p-8">
          <p className="text-sm font-semibold uppercase tracking-wider text-terracotta">
            {page.ctaEyebrow}
          </p>
          <h2 className="mt-2 font-display text-2xl font-semibold text-forest-dark">
            {page.ctaTitle}
          </h2>
          <p className="mt-3 max-w-2xl whitespace-pre-line text-bark-muted">
            {page.ctaText}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a
              href="/pose#devis"
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-terracotta px-6 text-sm font-semibold text-white transition-colors hover:bg-terracotta-dark"
            >
              Demander un devis pose
            </a>
            <a
              href="/contact"
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-sand-300 bg-white px-6 text-sm font-semibold text-forest-dark transition-colors hover:bg-sand-200"
            >
              Nous contacter
            </a>
          </div>
        </div>
      </div>
    </>
  );
}
