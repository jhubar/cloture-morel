# URLs de recette — mises à jour 2026

Ouvrir les liens **dans l'ordre**, un par un, sur le serveur local (`npm run dev`).
Base par défaut : [http://localhost:3000](http://localhost:3000). Si le port change, remplacer dans le navigateur.

Chaque ligne = une page à inspecter. Cocher au fur et à mesure.

---

## 1. Piquets acacia — tarifs palette + camion

- [ ] [Catalogue — Piquets bois](http://localhost:3000/catalogue?famille=piquets-en-robiniers-faux-acacia-ronds)

**À vérifier :**

| Variante | Palette 2026 | €/pc | Camion €/pc | Nbre/palette |
|---|---:|---:|---:|---:|
| 160 cm Ø 8/10 | 529,00 | 5,29 | 4,90 | 100 |
| 160 cm Ø 10/12 | 553,00 | 7,90 | 7,32 | 70 (65 à 70) |
| 180 cm Ø 8/10 | 595,00 | 5,95 | 5,51 | 100 |
| 180 cm Ø 10/12 | 622,30 | 8,89 | 8,23 | 70 |
| 200 cm Ø 8/10 | 661,00 | 6,61 | 6,12 | 100 |
| 200 cm Ø 10/12 | 691,60 | 9,88 | 9,15 | 70 |
| 250 cm Ø 8/10 | 827,00 | 8,27 | 7,65 | 100 |
| 250 cm Ø 10/12 | 864,50 | 12,35 | 11,43 | 70 |
| 300 cm Ø 10/12 | 1 037,40 | 14,82 | 13,72 | 70 |
| 350 cm Ø 10/12 | 1 210,30 | 17,29 | 16,00 | **70** (était 60) |
| 350 cm Ø 12/14 (hors PDF) | 1 317,00 | 26,34 | 24,39 | 50 |
| 450 cm Ø 12/14 (hors PDF) | 1 693,50 | 33,87 | 31,36 | 50 |

Ajouter 1 palette au panier, puis ouvrir le [panier](http://localhost:3000/panier) : le total doit être le **prix palette**, pas le prix pièce.

---

## 2. Barrières galvanisées — montants et ordre catalogue

- [ ] [Catalogue — Barrières métal](http://localhost:3000/catalogue?famille=barrieres-galvanisees)
- [ ] [7 tubes fixes H.120](http://localhost:3000/catalogue?famille=barrieres-galvanisees&category=barrieres-fixes-en-7-tubes-h-120-cm) — 133,53 / 285,00 / 340,00 € · dimensions 365 / 460 / 600 cm dans cet ordre
- [ ] [Extensibles 5 tubes](http://localhost:3000/catalogue?famille=barrieres-galvanisees&category=barrieres-extensibles-en-5-tubes-h-120-cm) — 350,00 / 400,00 €
- [ ] [Demi grillagées H.120](http://localhost:3000/catalogue?famille=barrieres-galvanisees&category=barrieres-demi-grillagees-h-120-cm) — 135,00 / 224,12 / 256,46 / 300,00 / 387,80 € · 600 cm sans photo d’une autre dimension
- [ ] [Entièrement grillagées H.150 / H.180](http://localhost:3000/catalogue?famille=barrieres-galvanisees&category=barrieres-entierement-grillagees-h-150-cm-et-h-180-cm) — 266,02 / 486,99 / 594,35 €
- [ ] [Poteaux galvanisés](http://localhost:3000/catalogue?famille=barrieres-galvanisees&category=poteaux-galvanises-pour-barrieres) — Support 98,83 / 148,38 € · Récepteur 81,58 / 138,70 € · photos support / récepteur. Un nouveau poteau sans photo n’emprunte pas les photos Support / Récepteur.
- [ ] [Quincaillerie](http://localhost:3000/catalogue?famille=barrieres-galvanisees&category=quincailleries-pour-barrieres-galvanisees) — 24,32 / 11,13 / 23,84 / 23,00 €
- [ ] [Passage canadien](http://localhost:3000/catalogue?famille=barrieres-galvanisees&category=passage-canadien) — 2 150,00 € · 2 photos
- [ ] [Fabrication sur mesure](http://localhost:3000/catalogue?famille=barrieres-galvanisees&category=fabrication-sur-mesure-barrieres-galvanisees) — À convenir
- [ ] [Ganivelles H.50 cm](http://localhost:3000/catalogue?famille=ganivelles-en-robiniers-faux-acacia&category=ganivelles-en-robiniers-faux-acacia) — la hauteur H.50 cm garde ses propres photos, même si la longueur de rouleau est « 10 mètres »

---

## 3. Outillage — clameuse + dérouleuse

- [ ] [Catalogue — Outillage & accessoires](http://localhost:3000/catalogue?famille=outillage-et-accessoires-clotures)

**À vérifier :** la note d’un article s’affiche sur la fiche, y compris quand plusieurs modèles sont regroupés. Sur **Enfonce pieux hydraulique / brise roche**, choisir VHD 90S puis VHD 120S : la note change avec le modèle (pelle 0,75-2 tonnes, puis 1,5-2 tonnes). Sur **Dérouleuse de grillage**, la note de « Pour pelles » et celle de « Pour chargeur et tracteur » s’affichent selon le modèle. Un article seul, comme **Cloche enfonce pieux**, montre aussi sa note. Ajouter **Clames Senco 33 mm** au panier : le panier reprend « 1 seau de 2700 clames » et la note Senco.

- [ ] [Catalogue — Matériel électrique](http://localhost:3000/catalogue?famille=materiel-electrique)

**À vérifier :** la famille apparaît dans la grille. Le texte sous le titre reprend la description publiée dans l’admin Prix. Les articles Conducteurs, Isolateurs, Câble de terre et les autres fiches publiées sont visibles.

- [ ] [Catalogue — Abris et boxes](http://localhost:3000/catalogue?famille=abris-et-boxes)

**À vérifier :** sous le titre, les deux paragraphes publiés dans l’admin s’affichent en entier (« Nous concevons et réalisons des abris et boxes… », puis « Nous prenons en charge votre projet de A à Z… »). L’ancienne phrase « Abris et boxes pour animaux et rangement. » n’apparaît plus. La fiche **Abris — Sur mesure** est visible, prix **Sur demande**.

**Clameuse Stockade — à sélectionner dans le picker de variantes :**

| Référence | Prix HTVA |
|---|---:|
| Stockade ST315I | 1 190,00 |
| Consommable ST 315I (pack) | 159,00 |
| Clames Senco 33 mm | 147,00 |
| Clames Senco 40 mm | 128,00 |
| Cartouche de gaz | 12,00 |
| Carton de cartouches de gaz | 120,00 |

**Dérouleuse de grillage (« Pour pelles ») :**

- [ ] Ouvrir la galerie : 11 photos (1–8 existantes + **9, 10, 11** nouvelles)
- Prix : 7 500,00 €

---

## 4. Page matériel — dérouleuses + atelier / ferronnerie

- [ ] [Matériel](http://localhost:3000/materiel)
- [ ] [Matériel — Dérouleuses](http://localhost:3000/materiel#materiel-derouleuses) — galerie 11 photos
- [ ] [Matériel — Atelier](http://localhost:3000/materiel#materiel-atelier)
- [ ] [Matériel — Ferronnerie](http://localhost:3000/materiel#materiel-atelier-ferronnerie)

**À vérifier :** le titre et le texte du haut de page, les points à puce de chaque fiche, les fiches Ferronnerie et le bandeau du bas correspondent à l’admin Matériel. Les descriptions en plusieurs paragraphes gardent leurs retours à la ligne. Une fiche Ferronnerie ajoutée dans l’admin apparaît sous l’atelier, avec « Photos à venir » tant qu’aucune photo n’est publiée. Les points orange d’une fiche Ferronnerie apparaissent sous sa description. Une fiche retirée n’apparaît plus.

**Sous-paragraphes Ferronnerie :**

| Sous-paragraphe | Attendu |
|---|---|
| Réalisation de bacs en corten | Titre + texte sur mesure / patine corten + **galerie 2 photos** (plus de placeholder) |
| Couvre-mur en corten | Titre + texte sur mesure / patine corten + « Photos à venir » |
| Équilibrage de rotors à axe horizontal | Titre + « Description à compléter » + « Photos à venir » |

---

## 5. Parcours panier / devis (après avoir ajouté des articles)

- [ ] [Panier](http://localhost:3000/panier)
- [ ] [Pose](http://localhost:3000/pose)
- [ ] [Pose / devis](http://localhost:3000/pose#devis)

**À vérifier :** le titre de page, les cartes Domaines d’intervention et Services complémentaires (une carte masquée dans l’admin n’apparaît plus), la galerie « Quelques réalisations » (photos, ordre, légendes) et le texte d’introduction des photos du devis correspondent à l’admin Pose. Le récapitulatif reprend les libellés des questions Terrain. Sur « Je sais déjà ce que je veux », chaque carte montre l’Aide (ex. « Bovins, ovins… ») et le texte Pour qui.

Vérifier qu'un piquet est bien facturé **à la palette** et qu'un consommable Stockade est facturé **à l'unité**.

---

## 6. Pages de contexte (régression rapide)

- [ ] [Accueil](http://localhost:3000/)

**À vérifier :** le carrousel du haut de page fait défiler les réalisations. Sur ordinateur, tablette et smartphone, la photo adaptée s’affiche ; si une taille n’a pas de photo dédiée, la photo ordinateur est utilisée. Les textes du bandeau restent inchangés.

- [ ] [Catalogue (grille familles)](http://localhost:3000/catalogue)

**À vérifier :** les familles Matériel électrique et Abris et boxes sont visibles. La carte **Abris et boxes** reprend le premier paragraphe de la description publiée dans l’admin. Chaque famille de la grille montre la photo principale choisie dans l’admin **Photos des familles**.
- [ ] [Contact](http://localhost:3000/contact)

---

## Rappel tests automatisés

```bash
npm test
```

Les tests vérifient les invariants du catalogue (prix positif ou libellé connu, palettes, identifiants uniques), pas un tarif figé.

---

## 7. Admin prix (privé, non indexé)

- [ ] [Admin prix](http://localhost:3000/admin)

Page absente du menu et du footer. Sans les variables d'environnement, l'adresse répond comme une page introuvable. Avec le mot de passe : tableau des intitulés, description de chaque gamme (une ligne = une information), longueurs et diamètres des piquets, ordre des photos, prix, recherche, saisie `5,29`, refus d'un montant négatif ou d'un intitulé vide, récapitulatif avant publication. `noindex`, absente du sitemap.

**À vérifier :** dans Prix, **Matériel électrique** et **Abris et boxes** s’ouvrent avec la même gestion que l’outillage : ajout d’article, famille, modèle, prix, conditionnement, photos, Monter/Descendre. Après l’outillage, le premier article d’une gamme vide propose bien le champ **Nouvelle famille**. Le lien **Voir la page Catalogue** ouvre le catalogue publié.

**À vérifier :** dans Prix, chaque gamme **Barrières métal** (7 tubes, extensibles, demi-grillagées, entièrement grillagées, poteaux, quincailleries, passage canadien, sur mesure) s’ouvre avec ajout, retrait, photos et Monter/Descendre, sans conditionnement. L’ordre choisi apparaît ensuite sur le catalogue.

- [ ] [Admin — Matériel](http://localhost:3000/admin)

**À vérifier :** l’onglet **Matériel** montre le haut et le bas de page, chaque fiche (dénomination, description, points, prix, photos) et la section **Ferronnerie**. Chaque fiche a **Masquer sur le site** ; une fiche masquée reste dans **Masqué sur le site** avec **Afficher sur le site**, et ses points restent modifiables. Le lien **Aller à la ferronnerie** descend jusqu’à cette section. On peut modifier le titre de section, puis ajouter, masquer, réafficher et réordonner les fiches (titre, description, **points orange**, photos). Chaque fiche Ferronnerie, y compris une fiche ajoutée, a **Ajouter un point**. Si un point n’a pas d’intitulé, **Masquer sur le site** reste inactif et un message demande de corriger les points. Une galerie de l’atelier ou de la Ferronnerie accepte jusqu’à **35 photos**. Un point sans intitulé, ou une fiche Ferronnerie sans titre ou description, bloque la publication.

- [ ] [Admin — Pose](http://localhost:3000/admin)

**À vérifier :** l’onglet **Pose** permet de modifier le titre et le texte du haut de page, les cartes, la galerie des réalisations (photos, ordre, légendes) et le parcours du devis. Chaque carte Domaines d’intervention et Services complémentaires a **Masquer sur le site** ; une carte masquée reste éditable dans **Masquées sur le site** avec **Afficher sur le site**, et revient à sa place d’origine. **Remettre** une question, un animal ou une proposition du devis la replace aussi à son rang. La dernière carte visible ne peut pas être masquée. Les photos de proposition ont une légende. Le lien **PDF du devis** descend jusqu’au PDF Pose.

- [ ] [Admin — Accueil](http://localhost:3000/admin)

**À vérifier :** l’onglet **Accueil** permet d’ajouter, retirer et réordonner les diapositives du carrousel. Chaque diapositive a une photo **Ordinateur**, et peut avoir une photo **Tablette** et **Smartphone**. Si tablette ou smartphone est vide, le texte indique que la photo ordinateur est utilisée. **Choisir une photo existante** ouvre le sélecteur sous la diapositive, avec les réalisations et une recherche. Les textes du bandeau ne sont pas modifiables. **Voir la page d’accueil** ouvre le site publié dans un nouvel onglet.

- [ ] [Admin — Photos des familles](http://localhost:3000/admin)

**À vérifier :** dans **Catalogue**, le sous-onglet **Photos des familles** montre une photo par famille. On peut reprendre une photo de cette famille ou en envoyer une nouvelle, qui remplace l’affichée. La légende est modifiable. **Matériel électrique** et **Abris et boxes** peuvent rester sans photo.
