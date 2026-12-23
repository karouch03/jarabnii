# Cahier des Charges — Projet Jarbnii

**Date :** 23 décembre 2026  
**Projet :** Jarbnii — Boutique E-commerce de mode minimaliste (Tunisie)  
**Modèle commercial :** Paiement à la livraison uniquement (**COD — Cash on Delivery**), devise **TND**  
**Couverture géographique :** 24 gouvernorats tunisiens  
**Langues :** Français (`fr`), Arabe (`ar` — RTL complet), Anglais (`en`)  
**Objectif :** Finaliser, sécuriser, optimiser et mettre en production une plateforme e-commerce complète, fiable et maintenable.

---

## 1. Présentation du projet & périmètre

### 1.1 Objectifs
- Proposer une boutique de mode en ligne (vêtements, chaussures, accessoires) fluide et éditoriale adaptée au marché tunisien.
- Offrir une expérience différenciante avec **Jarbnii Look** (photos éditoriales avec hotspots interactifs, architecture prête pour calques `composite_2d` et modèles 3D `.glb`/`.gltf` via Three.js).
- Permettre la gestion complète du catalogue, des variantes (taille/couleur/stock), des commandes COD, des looks et des frais de livraison par gouvernorat depuis un espace `/admin`.
- Garantir un fonctionnement hybride **Mode Démo** (local sans Supabase) et **Mode Production** (connecté à Supabase PostgreSQL, Auth & Storage).

### 1.2 Utilisateurs cibles & rôles
| Rôle | Description | Accès |
| :--- | :--- | :--- |
| **Client visiteur** | Parcourt le catalogue, explore Jarbnii Look, gère son panier, passe commande en COD | Pages publiques + `POST /api/orders` |
| **Manager** (`manager`) | Gère les commandes et le suivi opérationnel (selon règles RLS) | `/admin` (rôle défini dans `admin_profiles`) |
| **Admin** (`admin`) | Gère catalogue, looks, commandes et livraison | `/admin` |
| **Propriétaire** (`owner`) | Contrôle total incluant la gestion de `admin_profiles` | `/admin` + gestion des rôles via `is_owner()` |

---

## 2. Stack technologique (existant & validé)

| Couche | Technologie | Version (`package.json`) | Rôle |
| :--- | :--- | :--- | :--- |
| **Framework Fullstack** | Next.js (App Router) | `^15.3.1` | SSR, RSC, routage, API Routes |
| **UI Library** | React / React DOM | `^19.1.0` | Interface interactive |
| **Langage** | TypeScript | `^5.8.3` | Typage strict aligné sur PostgreSQL (`src/types/database.ts`) |
| **Styling** | Tailwind CSS + PostCSS | `^4.1.4` | Design system minimaliste + support RTL |
| **Animations** | Motion | `^12.9.2` | Transitions fluides (drawer, looks, sections) |
| **Icônes** | Lucide React | `^0.503.0` | Iconographie cohérente |
| **Rendu 3D** | Three.js (`GLTFLoader`, `OrbitControls`) | `^0.188.0` | Visionneuse WebGL `.glb` / `.gltf` pour Jarbnii Look |
| **Validation** | Zod | `^3.24.3` | Validation stricte des payloads API |
| **Backend / BDD** | Supabase (`@supabase/supabase-js`, `@supabase/ssr`) | `^2.49.4` / `^0.6.1` | PostgreSQL, Auth, Storage (`jarbnii-media`), RLS, RPC |
| **Déploiement cible** | Vercel (recommandé) + Supabase Cloud | — | Hébergement Edge/Node.js + CI/CD Git |

---

## 3. Architecture technique

### 3.1 Architecture globale du système

```mermaid
flowchart TB
  subgraph Client["Navigateur Client (FR / AR RTL / EN)"]
    UI["Pages Next.js App Router\n/, /boutique, /look, /commande, /admin"]
    CTX["Contextes React\nLanguageContext & CartContext (localStorage)"]
    THREE["LookModelViewer\nThree.js (WebGL .glb/.gltf)"]
  end

  subgraph Server["Serveur Next.js (App Router & API Routes)"]
    RSC["Server Components\n(catalog-service.ts)"]
    API_POST["POST /api/orders\n(Zod + validation téléphone TN)"]
    API_ADMIN["GET /api/orders\nPATCH /api/orders/[id]\nGET /api/orders/export"]
  end

  subgraph Supabase["Supabase Platform"]
    AUTH["Supabase Auth\n(Sessions cookies SSR)"]
    DB[("PostgreSQL (11 tables)\nRLS + Fonctions RPC atomiques")]
    STORAGE["Supabase Storage\nBucket public: jarbnii-media"]
  end

  subgraph Fallback["Mode Démonstration (hors prod)"]
    SEED["seed-catalog.ts\n24 produits, 4 looks, 24 gouvernorats"]
  end

  UI --> CTX
  UI --> THREE
  UI --> RSC
  UI --> API_POST
  UI --> API_ADMIN

  RSC --> DB
  RSC -.->|Si Supabase non configuré| SEED
  API_POST -->|clé service_role (à corriger)| DB
  API_ADMIN --> AUTH
  API_ADMIN --> DB
  UI -->|Upload admin| STORAGE
```

### 3.2 Architecture des dossiers (état actuel)
```text
jarbnii/
├── public/images/                # Images locales de démo (looks/ & products/)
├── supabase/
│   ├── migrations/
│   │   ├── 20261221000001_initial_schema.sql
│   │   ├── 20261222000001_security_fixes.sql
│   │   └── 20261223000001_stock_quantities.sql   # ⚠️ À consolider (voir § 6)
│   ├── seed.sql                  # Données de démonstration
│   └── seed-production.sql       # Données initiales production
└── src/
    ├── app/
    │   ├── page.tsx              # Accueil éditorial
    │   ├── boutique/             # Catalogue + fiche produit /[slug]
    │   ├── look/                 # Studio Jarbnii Look
    │   ├── commande/             # Tunnel de commande COD
    │   ├── a-propos/             # Page marque
    │   ├── confidentialite/      # Politique de confidentialité
    │   ├── admin/                # Tableau de bord + /admin/login
    │   └── api/orders/           # POST/GET orders, PATCH [id], GET export CSV
    ├── components/               # admin/, cart/, catalog/, home/, layout/, look/, ui/
    ├── contexts/                 # LanguageContext, CartContext
    ├── lib/
    │   ├── data/                 # catalog-service.ts, seed-catalog.ts, store-utils.ts
    │   ├── i18n/                 # translations.ts (FR/EN/AR)
    │   ├── supabase/             # client.ts, server.ts, admin.ts, config.ts
    │   └── store-contact.ts      # Coordonnées publiques via env
    └── types/database.ts         # Contrats TypeScript alignés sur PostgreSQL
```

---

## 4. Modélisation & Diagrammes

### 4.1 Diagramme Entité-Relation (BDD PostgreSQL — 11 tables)

```mermaid
erDiagram
  categories ||--o{ products : "contient"
  products ||--o{ product_variants : "décline"
  products ||--o{ product_images : "illustre"
  looks ||--o{ look_items : "compose"
  looks ||--o{ look_media : "affiche"
  products ||--o{ look_items : "référencé par"
  orders ||--o{ order_items : "détaille"
  products ||--o{ order_items : "snapshot"
  product_variants ||--o{ order_items : "déduit stock"
  shipping_rates ||--o{ orders : "tarife"

  categories {
    uuid id PK
    text slug UK
    text name_fr
    text name_en
    text name_ar
    boolean is_active
  }

  products {
    uuid id PK
    text sku UK
    text slug UK
    uuid category_id FK
    numeric price
    numeric compare_at_price
    boolean is_featured
    boolean is_new
    boolean is_popular
    boolean is_active
  }

  product_variants {
    uuid id PK
    uuid product_id FK
    text sku UK
    text size
    text color
    int stock
    int low_stock_threshold
    numeric price_override
    boolean is_active
  }

  product_images {
    uuid id PK
    uuid product_id FK
    text url
    text color
    boolean is_primary
  }

  looks {
    uuid id PK
    text slug UK
    text code
    text render_mode
    boolean is_active
  }

  look_items {
    uuid id PK
    uuid look_id FK
    uuid product_id FK
    numeric hotspot_x
    numeric hotspot_y
  }

  look_media {
    uuid id PK
    uuid look_id FK
    text mode
    text media_url
    text combination_key
    jsonb layer_metadata
    jsonb model_metadata
  }

  orders {
    uuid id PK
    text order_number UK
    order_status status
    text payment_method
    text customer_name
    text customer_phone
    text governorate_code
    numeric subtotal
    numeric shipping_fee
    numeric total
    boolean stock_deducted
  }

  order_items {
    uuid id PK
    uuid order_id FK
    uuid product_id FK
    uuid variant_id FK
    numeric unit_price
    int quantity
    numeric line_total
  }

  shipping_rates {
    uuid id PK
    text governorate_code UK
    text governorate_fr
    numeric fee
    numeric free_shipping_threshold
    boolean is_active
  }

  admin_profiles {
    uuid id PK
    uuid user_id FK
    text email
    text role
    boolean is_active
  }
```

### 4.2 Diagramme de séquence — Passage d'une commande COD

```mermaid
sequenceDiagram
  actor Client
  participant Web as Next.js (/commande)
  participant API as POST /api/orders
  participant AdminClient as createAdminSupabaseClient()
  participant DB as PostgreSQL RPC create_order_cod

  Client->>Web: Valide formulaire (nom, tél TN, gouvernorat, adresse)
  Web->>API: POST JSON (infos client + items panier)
  API->>API: Validation Zod + normalisation téléphone tunisien
  API->>AdminClient: Appel RPC sécurisé (service_role)
  AdminClient->>DB: create_order_cod(...)
  DB->>DB: Advisory lock téléphone (max 5 commandes / heure)
  DB->>DB: Agrégation doublons par variant_id + verrou FOR UPDATE
  DB->>DB: Vérification stock + recalcul prix serveur & frais livraison
  DB->>DB: Insert orders + order_items (prix figés) + déduction stock si on_create
  DB-->>API: { id, order_number, subtotal, shipping_fee, total, status }
  API-->>Web: HTTP 201 Created
  Web-->>Client: Confirmation + numéro de commande (JRB-YYYY-XXXXXXXX)
```

### 4.3 Cycle de vie d'une commande & gestion du stock

```mermaid
stateDiagram-v2
  [*] --> new : Création commande
  new --> confirmed : Confirmation admin (déduit stock si on_confirm)
  new --> cancelled : Annulation (restaure stock si déjà déduit)
  confirmed --> preparing : Préparation colis
  preparing --> shipped : Expédition transporteur
  shipped --> delivered : Livrée & encaissée (COD)
  shipped --> returned : Retour client (restaure stock)
  confirmed --> cancelled : Annulation (restaure stock)
  preparing --> cancelled : Annulation (restaure stock)
  delivered --> returned : Retour après livraison (restaure stock)
```

---

## 5. Exigences fonctionnelles

### 5.1 Front-office (Client)
- **Accueil (`/`)** : hero éditorial, sections nouveautés / populaires, mise en avant Jarbnii Look.
- **Catalogue (`/boutique`)** : filtres (catégorie, prix, disponibilité, recherche), tri, aperçu rapide (`ProductQuickView`).
- **Fiche produit (`/boutique/[slug]`)** : galerie multi-images, sélection couleur/taille dynamique avec stock réel, ajout panier.
- **Jarbnii Look (`/look`)** : mode `photo` avec hotspots cliquables (`+`), architecture prête pour `composite_2d` (calques PNG) et `model_3d` (`.glb`/`.gltf`).
- **Panier & Checkout COD (`/commande`)** : panier persistant (`localStorage`), calcul automatique des frais selon le gouvernorat et le seuil de gratuité, validation téléphone tunisien (8 chiffres commençant par `2, 3, 4, 5, 7, 9`).
- **Multilingue** : bascule instantanée `FR` / `AR` (RTL complet) / `EN`.
- **Pages légales & marque** : `/a-propos`, `/confidentialite` (+ à ajouter : `/conditions-generales` / retours & échanges).

### 5.2 Back-office (`/admin`)
- Authentification Supabase (`/admin/login`) et contrôle du rôle dans `admin_profiles`.
- Vue d'ensemble : KPIs (commandes, CA livré en TND, alertes stock faible).
- CRUD Produits, variantes (SKU, taille, couleur, stock), images (upload vers `jarbnii-media`).
- CRUD Catégories et Looks (hotspots, médias).
- Gestion des commandes : recherche, filtrage, changement de statut transactionnel avec mise à jour du stock, export CSV UTF-8.
- Paramétrage des frais de livraison et délais pour les 24 gouvernorats.

---

## 6. Modifications obligatoires & anomalies détectées (Audit du code)

| Priorité | Fichier / Zone | Problème identifié | Modification à effectuer |
| :--- | :--- | :--- | :--- |
| **CRITIQUE** | `src/app/api/orders/route.ts` | `20261222000001_security_fixes.sql` révoque l'exécution de `create_order_cod` pour `public, anon, authenticated` (réservé à `service_role`), mais `POST /api/orders` appelle `createServerSupabaseClient()` (clé `anon`). **En production, toute commande va échouer.** | Utiliser `createAdminSupabaseClient()` dans `POST /api/orders` (tout en vérifiant que `SUPABASE_SERVICE_ROLE_KEY` est défini). |
| **CRITIQUE** | `supabase/migrations/20261223000001_stock_quantities.sql` | Écrase `update_order_status_with_stock` en perdant le `GROUP BY variant_id` (agrégation des doublons) et les clauses `REVOKE/GRANT` de la migration `20261222000001_security_fixes.sql`. | Fusionner/corriger la migration pour conserver `GROUP BY variant_id`, la vérification `stock >= v_item.quantity` et les `REVOKE/GRANT`. |
| **ÉLEVÉ** | `src/app/admin/page.tsx` & `src/app/api/orders/**` | Vérifient uniquement `userData.user` (tout utilisateur authentifié), sans vérifier côté serveur que l'utilisateur existe dans `admin_profiles` avec `is_active = true`. | Créer un helper serveur `requireAdmin()` et l'appeler dans `/admin/page.tsx`, `GET /api/orders`, `PATCH /api/orders/[id]` et `GET /api/orders/export`. |
| **ÉLEVÉ** | `src/app/api/orders/route.ts` | Retourne parfois `error.message` brut de PostgreSQL dans la réponse HTTP (statut `409`). | Mapper proprement les erreurs métier (stock insuffisant, anti-spam, gouvernorat) vs erreurs techniques (`500` générique). |
| **MOYEN** | `next.config.ts` & composants images | `images: { unoptimized: true }` et balises `<img>` brutes. | Optimiser les images (format WebP, dimensions, lazy loading, ou activation de l'optimisation Next.js). |
| **MOYEN** | `src/components/admin/AdminDashboardClient.tsx` | Fichier monolithique de ~70 Ko (difficile à tester et maintenir). | Découper en composants dédiés : `AdminOverviewTab`, `AdminProductsTab`, `AdminCategoriesTab`, `AdminLooksTab`, `AdminOrdersTab`, `AdminShippingTab`. |
| **MOYEN** | `.env.local` & `src/lib/store-contact.ts` | Variables publiques de contact boutique (`NEXT_PUBLIC_STORE_PHONE`, `EMAIL`, `INSTAGRAM`) et `NEXT_PUBLIC_SITE_URL` à valider avant lancement. | Renseigner les vraies valeurs dans `.env.local` et dans l'hébergeur (Vercel). |

---

## 7. Étapes de finalisation (Plan d'action complet)

### Phase 1 — Correctifs critiques & sécurité (Priorité immédiate)
- [ ] Corriger `src/app/api/orders/route.ts` pour utiliser `createAdminSupabaseClient()` lors de l'appel à `create_order_cod` et assainir la gestion d'erreurs.
- [ ] Consolider `supabase/migrations/20261223000001_stock_quantities.sql` avec le `GROUP BY variant_id` et les `REVOKE/GRANT`.
- [ ] Ajouter le helper serveur `requireAdmin()` et sécuriser `/admin/page.tsx`, `GET /api/orders`, `PATCH /api/orders/[id]` et `GET /api/orders/export`.
- [ ] Ajouter une protection anti-spam par IP / validation supplémentaire sur `POST /api/orders` (en complément du verrou téléphone en BDD).

### Phase 2 — Finalisation Base de Données & Environnement Supabase
- [ ] Vérifier et exécuter les migrations dans l'ordre exact sur Supabase (`initial_schema` → `security_fixes` → `stock_quantities` corrigé).
- [ ] Exécuter `supabase/seed-production.sql` (24 gouvernorats + catégories) — sans données de démo.
- [ ] Créer le compte propriétaire dans Supabase Auth et l'insérer dans `admin_profiles` avec le rôle `'owner'`.
- [ ] Tester le bucket Storage `jarbnii-media` (upload/lecture/suppression admin uniquement).
- [ ] Configurer `.env.local` avec toutes les clés réelles et valider `STOCK_DEDUCTION_MODE` (`on_create` ou `on_confirm`).

### Phase 3 — Fonctionnalités manquantes (Produit complet)
- [ ] **Suivi de commande client (`/suivi`)** : recherche sécurisée par numéro `JRB-YYYY-...` + téléphone client.
- [ ] **Pages légales & UI système** : ajouter `/conditions-generales` (livraison, retours, échanges Tunisie), `src/app/not-found.tsx` (404 personnalisée), et valider `/confidentialite`.
- [ ] **Notifications commandes** : alerte e-mail / WhatsApp / Telegram vers le propriétaire à chaque nouvelle commande.
- [ ] **Refactorisation Admin** : découper `AdminDashboardClient.tsx` en onglets modulaires pour faciliter l'évolution.
- [ ] **SEO & Partage** : ajouter `sitemap.ts`, `robots.ts`, métadonnées dynamiques par produit (`generateMetadata`) et Open Graph.
- [ ] **Jarbnii Look (optionnel avancé)** : intégrer les vrais assets `composite_2d` (PNG transparents) et/ou modèles `.glb`/`.gltf` optimisés.

### Phase 4 — Tests, Assurance Qualité & Performance
- [ ] Vérifier `npm run lint` et `npm run build` sans aucune erreur TypeScript/ESLint.
- [ ] Tester le parcours complet E2E : catalogue → variantes → panier → commande COD → admin → changement statut → annulation/retour (vérifier la restauration exacte du stock).
- [ ] Tester le mode **Arabe RTL**, mobile responsive (iOS/Android), et la gestion des erreurs (stock épuisé, double soumission, utilisateur non-admin).
- [ ] Optimiser le chargement des images (poids des JPG dans `public/images/` comme `knit-sweater.jpg` ~665 Ko, conversion en WebP).

### Phase 5 — Mise en ligne (Production)
- [ ] Déployer le dépôt sur **Vercel** avec les variables d'environnement de production.
- [ ] Configurer le nom de domaine personnalisé + HTTPS.
- [ ] Mettre à jour `NEXT_PUBLIC_SITE_URL` et **Supabase Auth → URL Configuration** (Redirect URLs).
- [ ] Effectuer une commande test réelle puis la passer en `cancelled` pour vérifier le cycle complet en prod.

---

## 8. Critères de validation (« Definition of Done »)
1. `npm run build` réussit sans erreur.
2. Une commande COD réelle crée bien les enregistrements `orders` + `order_items` via `service_role`, avec prix figés et stock mis à jour atomiquement.
3. Un compte authentifié **non présent** dans `admin_profiles` est bloqué sur `/admin` et sur toutes les API `/api/orders*` admin.
4. L'annulation/retour d'une commande restaure exactement le stock même si une variante apparaît en double.
5. L'affichage est parfaitement fonctionnel en `FR`, `EN` et `AR` (RTL), sur mobile et desktop.
6. Les coordonnées boutique réelles et les pages légales (`/confidentialite`, `/conditions-generales`) sont publiées et vérifiées.
