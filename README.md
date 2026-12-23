# Jarbnii — Boutique E-commerce sur mesure (Tunisie)

## Coordonnées et mise à jour du stock

Renseignez les variables publiques `NEXT_PUBLIC_STORE_PHONE`, `NEXT_PUBLIC_STORE_EMAIL` et `NEXT_PUBLIC_STORE_INSTAGRAM` avec les coordonnées validées par le propriétaire. Les coordonnées absentes ne sont pas affichées.

La migration `supabase/migrations/20261223000001_stock_quantities.sql` met à jour le calcul du stock lors du changement de statut. Vérifiez la version de la fonction déployée et appliquez cette migration dans Supabase après validation. Elle n'est pas exécutée par le build Next.js.

La page `/confidentialite` décrit les données utilisées par le formulaire et le navigateur. Le propriétaire doit valider et compléter cette information avant publication.

Boutique de mode minimaliste pour le marché tunisien (vêtements, chaussures, accessoires), développée avec **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Motion** et **Supabase** (PostgreSQL, Storage, Auth).

- **Paiement à la livraison uniquement (COD)** — aucun paiement en ligne.
- **Devise** : TND (Dinar tunisien).
- **Livraison** : 24 gouvernorats tunisiens.
- **Langues** : Français, Arabe (**RTL complet**), Anglais.
- **Expérience signature** : **Jarbnii Look** (photos préparées + hotspots interactifs + architecture prête pour calques 2D et vrais modèles 3D `.glb`/`.gltf`, sans fausse rotation CSS).

---

## 1. Installation

```bash
npm install
```

*(Sur Windows PowerShell, si `npm.ps1` est bloqué par la politique d'exécution, utilisez `npm.cmd install`.)*

---

## 2. Démarrage local

```bash
npm run dev
```

Ouvrez ensuite [http://localhost:3000](http://localhost:3000).

> **Mode démonstration intégré** : tant que `.env.local` n'est pas configuré, le site fonctionne immédiatement avec 24 produits réalistes, 4 looks interactifs, les 24 gouvernorats tunisiens et des commandes de démonstration. Les commandes passées sur `/commande` sont sauvegardées dans le navigateur et visibles immédiatement sur `/admin`.

---

## 3. Connexion du projet Supabase

1. Créez un projet sur [supabase.com](https://supabase.com).
2. Copiez `.env.example` vers `.env.local` :
   ```bash
   cp .env.example .env.local
   ```
3. Renseignez vos vraies clés (disponibles dans **Settings → API**) :
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://votre-projet.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=votre-cle-anon-publique
   SUPABASE_SERVICE_ROLE_KEY=votre-cle-service-role-privee
   NEXT_PUBLIC_SITE_URL=http://localhost:3000
   STOCK_DEDUCTION_MODE=on_create
   ```
   - `STOCK_DEDUCTION_MODE=on_create` : déduit le stock dès la création de la commande (par défaut).
   - `STOCK_DEDUCTION_MODE=on_confirm` : déduit le stock uniquement quand l'administrateur passe la commande en *Confirmée*.

---

## 4. Initialisation de la base de données

Dans le **SQL Editor** de Supabase, exécutez dans l'ordre :

1. [`supabase/migrations/20261221000001_initial_schema.sql`](supabase/migrations/20261221000001_initial_schema.sql)
   - Crée les 11 tables : `categories`, `products`, `product_variants`, `product_images`, `looks`, `look_items`, `look_media`, `orders`, `order_items`, `shipping_rates`, `admin_profiles`.
   - Active les indexation & recherche plein texte pour 100 à 10 000+ produits.
   - Configure Row Level Security (RLS) et le bucket Storage public `jarbnii-media`.
   - Crée les fonctions RPC transactionnelles `create_order_cod` (calcul des montants serveur + vérification de stock + prix figés dans `order_items`) et `update_order_status_with_stock` (gestion automatique des annulations/retours de stock).
2. [`supabase/seed.sql`](supabase/seed.sql)
   - Insère les 24 gouvernorats tunisiens, les 3 catégories, les produits de démonstration, variantes et looks.
3. Créez votre premier compte administrateur :
   - Dans **Authentication → Users**, créez un utilisateur (e-mail + mot de passe).
   - Puis dans SQL Editor, liez-le dans `admin_profiles` :
     ```sql
     insert into public.admin_profiles (user_id, email, full_name, role)
     values ('2d80a9cb-6f00-4c51-b543-414c4b53f943', 'admin@jarbnii.tn', 'Propriétaire Jarbnii', 'owner');
     ```

---

## 5. Gestion du catalogue & de l'espace admin

Rendez-vous sur `/admin` (ou `/admin/login` avec Supabase Auth actif) pour :

- Suivre les commandes reçues, les ventes livrées (TND), les meilleures ventes et les alertes de stock faible.
- Ajouter, modifier, publier ou masquer des produits et gérer le **stock par variante** (taille / couleur).
- Importer des images vers **Supabase Storage** (`jarbnii-media`).
- Gérer les catégories et les looks interactifs (**Jarbnii Look**).
- Rechercher des commandes, changer leur statut (`Nouvelle` → `Confirmée` → `En préparation` → `Expédiée` → `Livrée` / `Annulée` / `Retournée`) et **exporter en CSV** (UTF-8 compatible Excel).
- Ajuster les frais de livraison et seuils de gratuité par gouvernorat tunisien.

---

## 6. Architecture du module Jarbnii Look

- **Photos préparées (`photo`)** : actif avec transitions fluides via Motion et points interactifs (`+`).
- **Composition 2D (`composite_2d`)** : prévu via `look_media.layer_metadata` (`zIndex`, `anchor`, `blendMode`) pour empiler des PNG transparents alignés.
- **Modèles 3D (`model_3d`)** : prévu via `look_media.model_metadata` (`.glb` / `.gltf`). **Aucune rotation 3D factice en CSS n'est simulée** tant qu'aucun vrai fichier 3D n'est fourni.

---

## 7. Mise en ligne

1. Déployez le dépôt sur **Vercel** (ou tout hébergeur Node.js compatible Next.js).
2. Ajoutez les variables d'environnement de `.env.example` dans le panneau de l'hébergeur.
3. Configurez l'URL de production dans `NEXT_PUBLIC_SITE_URL` et dans **Supabase Auth → URL Configuration**.
4. Lancez un build de vérification avant publication :
   ```bash
   npm run build
   ```

---

## 8. Structure du projet

```text
src/
├── app/                 # Pages App Router (/, /boutique, /boutique/[slug], /look, /commande, /a-propos, /admin) + API
├── components/
│   ├── admin/           # Tableau de bord administrateur
│   ├── cart/            # Drawer panier + checkout COD
│   ├── catalog/         # Cartes produit, quick view, filtres catalogue, fiche produit
│   ├── home/            # Sections éditoriales homepage et page À propos
│   ├── layout/          # Barre d'annonce, header, footer
│   ├── look/            # LookHero, LookStudio, LookRenderer (photo / 2D / 3D)
│   └── ui/              # Logo provisoire Jarbnii, Toast
├── contexts/            # LanguageContext (FR / AR RTL / EN) & CartContext (localStorage)
├── lib/
│   ├── data/            # Seed (24 produits, 4 looks, 24 gouvernorats), service unifié, utilitaires CSV/TND
│   ├── i18n/            # Dictionnaires FR / EN / AR complets
│   └── supabase/        # Clients browser/server/admin + garde de configuration
└── types/               # Types TypeScript stricts alignés sur le schéma PostgreSQL
supabase/
├── migrations/          # Schéma SQL complet + RLS + RPC + Storage
└── seed.sql             # Données initiales SQL
```
"# jarabnii" 
