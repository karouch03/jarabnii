# دفتر الشروط التقني والوظيفي — مشروع Jarbnii

**التاريخ:** 23 ديسمبر 2026  
**المشروع:** Jarbnii — متجر إلكتروني للأزياء البسيطة (تونس)  
**نموذج البيع:** الدفع عند الاستلام فقط (**COD — Cash on Delivery**)، العملة: الدينار التونسي (**TND**)  
**التغطية الجغرافية:** 24 ولاية تونسية  
**اللغات:** الفرنسية (`fr`)، العربية (`ar` — دعم كامل لاتجاه RTL)، الإنجليزية (`en`)  
**الهدف:** استكمال المشروع وتأمينه وتحسينه ورفعه للإنتاج كمنصة تجارة إلكترونية متكاملة وموثوقة.

---

## 1. تقديم المشروع ونطاق العمل

### 1.1 الأهداف
- تقديم متجر أزياء إلكتروني (ملابس، أحذية، إكسسوارات) سريع وسلس وموجه للسوق التونسية.
- توفير تجربة مميزة عبر وحدة **Jarbnii Look** (صور تحريرية مع نقاط تفاعلية Hotspots، وبنية جاهزة لطبقات `composite_2d` ونماذج ثلاثية الأبعاد `.glb`/`.gltf` باستخدام Three.js).
- تمكين الإدارة من التحكم الكامل في المنتجات، المتغيرات (المقاس/اللون/المخزون)، طلبات الدفع عند الاستلام، الإطلالات، وتكاليف التوصيل حسب كل ولاية من خلال لوحة `/admin`.
- ضمان عمل المشروع بنظام مزدوج: **وضع تجريبي (Demo)** محلي بدون Supabase، و**وضع الإنتاج** المتصل بـ Supabase (PostgreSQL, Auth, Storage).

### 1.2 المستخدمون والأدوار
| الدور | الوصف | الصلاحيات |
| :--- | :--- | :--- |
| **زائر / حريف** | يتصفح الكتالوج، يجرب Jarbnii Look، يدير السلة، يرسل الطلب بالدفع عند الاستلام | الصفحات العامة + `POST /api/orders` |
| **مسير (`manager`)** | يتابع الطلبات والعمليات اليومية (حسب قواعد RLS) | `/admin` (حسب `admin_profiles`) |
| **مدير (`admin`)** | يدير المنتجات والإطلالات والطلبات والتوصيل | `/admin` |
| **مالك (`owner`)** | صلاحيات كاملة تشمل إدارة جدول `admin_profiles` | `/admin` + إدارة الأدوار عبر `is_owner()` |

---

## 2. التقنيات المستخدمة (الموجودة والمعتمدة)

| الطبقة | التقنية | الإصدار (`package.json`) | الدور |
| :--- | :--- | :--- | :--- |
| **إطار العمل** | Next.js (App Router) | `^15.3.1` | SSR, RSC، التوجيه، مسارات API |
| **مكتبة الواجهة** | React / React DOM | `^19.1.0` | بناء الواجهات التفاعلية |
| **لغة البرمجة** | TypeScript | `^5.8.3` | أنماط بيانات دقيقة مطابقة لـ PostgreSQL (`src/types/database.ts`) |
| **التنسيق** | Tailwind CSS + PostCSS | `^4.1.4` | تصميم عصري + دعم كامل للغة العربية RTL |
| **الحركات** | Motion | `^12.9.2` | انتقالات سلسة (السلة، الإطلالات، الأقسام) |
| **الأيقونات** | Lucide React | `^0.503.0` | مجموعة أيقونات موحدة |
| **العرض ثلاثي الأبعاد** | Three.js (`GLTFLoader`, `OrbitControls`) | `^0.188.0` | عارض WebGL للنماذج `.glb` / `.gltf` في Jarbnii Look |
| **التحقق من البيانات** | Zod | `^3.24.3` | التحقق الصارم من بيانات API |
| **الباك إند وقاعدة البيانات** | Supabase (`@supabase/supabase-js`, `@supabase/ssr`) | `^2.49.4` / `^0.6.1` | PostgreSQL، المصادقة Auth، التخزين (`jarbnii-media`)، RLS، RPC |
| **الاستضافة المستهدفة** | Vercel + Supabase Cloud | — | نشر مستمر CI/CD وأداء عالٍ |

---

## 3. البنية المعمارية للمشروع (Architecture)

### 3.1 المخطط العام للنظام

```mermaid
flowchart TB
  subgraph Client["متصفح الحريف (FR / AR RTL / EN)"]
    UI["صفحات Next.js App Router\n/, /boutique, /look, /commande, /admin"]
    CTX["React Contexts\nLanguageContext & CartContext (localStorage)"]
    THREE["LookModelViewer\nThree.js (WebGL .glb/.gltf)"]
  end

  subgraph Server["خادم Next.js (App Router & API Routes)"]
    RSC["Server Components\n(catalog-service.ts)"]
    API_POST["POST /api/orders\n(Zod + تحقق من رقم الهاتف التونسي)"]
    API_ADMIN["GET /api/orders\nPATCH /api/orders/[id]\nGET /api/orders/export"]
  end

  subgraph Supabase["منصة Supabase"]
    AUTH["Supabase Auth\n(جلسات Cookies SSR)"]
    DB[("PostgreSQL (11 جدولاً)\nRLS + دوال RPC ذرية")]
    STORAGE["Supabase Storage\nBucket عام: jarbnii-media"]
  end

  subgraph Fallback["الوضع التجريبي (قبل الربط)"]
    SEED["seed-catalog.ts\n24 منتجاً، 4 إطلالات، 24 ولاية"]
  end

  UI --> CTX
  UI --> THREE
  UI --> RSC
  UI --> API_POST
  UI --> API_ADMIN

  RSC --> DB
  RSC -.->|إذا لم يُفعّل Supabase| SEED
  API_POST -->|مفتاح service_role (يحتاج تعديل)| DB
  API_ADMIN --> AUTH
  API_ADMIN --> DB
  UI -->|رفع صور من الإدارة| STORAGE
```

### 3.2 هيكلة المجلدات الحالية
```text
jarbnii/
├── public/images/                # صور محلية تجريبية (looks/ و products/)
├── supabase/
│   ├── migrations/
│   │   ├── 20261221000001_initial_schema.sql
│   │   ├── 20261222000001_security_fixes.sql
│   │   └── 20261223000001_stock_quantities.sql   # ⚠️ يحتاج دمج وتصحيح (انظر القسم 6)
│   ├── seed.sql                  # بيانات تجريبية
│   └── seed-production.sql       # بيانات أولية للإنتاج
└── src/
    ├── app/
    │   ├── page.tsx              # الصفحة الرئيسية
    │   ├── boutique/             # الكتالوج + صفحة المنتج /[slug]
    │   ├── look/                 # استوديو Jarbnii Look
    │   ├── commande/             # إتمام الطلب بالدفع عند الاستلام
    │   ├── a-propos/             # صفحة تعريف بالعلامة
    │   ├── confidentialite/      # سياسة الخصوصية
    │   ├── admin/                # لوحة التحكم + /admin/login
    │   └── api/orders/           # POST/GET orders, PATCH [id], GET export CSV
    ├── components/               # admin/, cart/, catalog/, home/, layout/, look/, ui/
    ├── contexts/                 # LanguageContext, CartContext
    ├── lib/
    │   ├── data/                 # catalog-service.ts, seed-catalog.ts, store-utils.ts
    │   ├── i18n/                 # translations.ts (FR/EN/AR)
    │   ├── supabase/             # client.ts, server.ts, admin.ts, config.ts
    │   └── store-contact.ts      # بيانات التواصل العامة عبر متغيرات البيئة
    └── types/database.ts         # تعريفات TypeScript المطابقة لقاعدة البيانات
```

---

## 4. المخططات (Diagrams)

### 4.1 مخطط قاعدة البيانات (ERD — 11 جدولاً)

```mermaid
erDiagram
  categories ||--o{ products : "تحتوي"
  products ||--o{ product_variants : "تتفرع"
  products ||--o{ product_images : "تُعرض"
  looks ||--o{ look_items : "تتكون من"
  looks ||--o{ look_media : "تعرض"
  products ||--o{ look_items : "مرتبطة بـ"
  orders ||--o{ order_items : "تضم"
  products ||--o{ order_items : "لقطة منتج"
  product_variants ||--o{ order_items : "تخصم المخزون"
  shipping_rates ||--o{ orders : "تحسب التوصيل"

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

### 4.2 مخطط التسلسل — إنشاء طلب الدفع عند الاستلام (Sequence Diagram)

```mermaid
sequenceDiagram
  actor Client as الحريف
  participant Web as Next.js (/commande)
  participant API as POST /api/orders
  participant AdminClient as createAdminSupabaseClient()
  participant DB as PostgreSQL RPC create_order_cod

  Client->>Web: تعبئة النموذج (الاسم، الهاتف التونسي، الولاية، العنوان)
  Web->>API: إرسال JSON (بيانات الحريف + عناصر السلة)
  API->>API: التحقق بـ Zod + توحيد رقم الهاتف التونسي
  API->>AdminClient: استدعاء RPC آمن بمفتاح service_role
  AdminClient->>DB: create_order_cod(...)
  DB->>DB: قفل مؤقت لرقم الهاتف (أقصى حد: 5 طلبات في الساعة)
  DB->>DB: تجميع الكميات المكررة حسب variant_id + قفل FOR UPDATE
  DB->>DB: التحقق من المخزون + إعادة حساب السعر والتوصيل في الخادم
  DB->>DB: إدراج orders + order_items (تثبيت الأسعار) + خصم المخزون إن كان on_create
  DB-->>API: { id, order_number, subtotal, shipping_fee, total, status }
  API-->>Web: HTTP 201 Created
  Web-->>Client: تأكيد الطلب وإظهار رقم التتبع (JRB-YYYY-XXXXXXXX)
```

### 4.3 دورة حياة الطلب وحالة المخزون (State Diagram)

```mermaid
stateDiagram-v2
  [*] --> new : إنشاء الطلب
  new --> confirmed : تأكيد من الإدارة (يخصم المخزون إذا on_confirm)
  new --> cancelled : إلغاء (يعيد المخزون إذا خُصم مسبقاً)
  confirmed --> preparing : تحضير الطلب
  preparing --> shipped : شحن الطلب
  shipped --> delivered : تم التسليم والتحصيل (COD)
  shipped --> returned : إرجاع من الحريف (يعيد المخزون)
  confirmed --> cancelled : إلغاء (يعيد المخزون)
  preparing --> cancelled : إلغاء (يعيد المخزون)
  delivered --> returned : إرجاع بعد التسليم (يعيد المخزون)
```

---

## 5. المتطلبات الوظيفية

### 5.1 واجهة المتجر (للحريف)
- **الصفحة الرئيسية (`/`)** : عرض تحريري، قسم الجديد، الأكثر طلباً، وإبراز Jarbnii Look.
- **الكتالوج (`/boutique`)** : تصفية (الفئة، السعر، التوفر، البحث)، ترتيب، ومعاينة سريعة (`ProductQuickView`).
- **صفحة المنتج (`/boutique/[slug]`)** : معرض صور، اختيار اللون والمقاس حسب المخزون الفعلي، إضافة للسلة.
- **استوديو Jarbnii Look (`/look`)** : وضع الصور (`photo`) مع نقاط تفاعلية (`+`)، وبنية جاهزة لوضع الطبقات (`composite_2d`) والنماذج ثلاثية الأبعاد (`model_3d`).
- **السلة وإتمام الطلب (`/commande`)** : سلة محفوظة في `localStorage`، حساب تلقائي لمصاريف التوصيل والحد المجاني لكل ولاية، تحقق من رقم الهاتف التونسي (8 أرقام تبدأ بـ `2, 3, 4, 5, 7, 9`).
- **تعدد اللغات** : التبديل الفوري بين الفرنسية، العربية (**RTL كامل**)، والإنجليزية.
- **الصفحات القانونية والتعريفية** : `/a-propos`، `/confidentialite` (وإضافة `/conditions-generales` لشروط التوصيل والإرجاع).

### 5.2 لوحة الإدارة (`/admin`)
- تسجيل الدخول عبر Supabase Auth (`/admin/login`) مع التحقق من الصلاحية في `admin_profiles`.
- نظرة عامة: مؤشرات الأداء (الطلبات، المبيعات المسلمة بـ TND، تنبيهات نفاد المخزون).
- إدارة المنتجات، المتغيرات (SKU، المقاس، اللون، المخزون)، والصور (الرفع إلى `jarbnii-media`).
- إدارة الفئات والإطلالات (مواقع النقاط التفاعلية والوسائط).
- إدارة الطلبات: بحث، تصفية، تغيير الحالة مع تحديث المخزون آلياً، وتصدير CSV متوافق مع Excel.
- تعديل أسعار وآجال التوصيل لـ 24 ولاية تونسية.

---

## 6. التعديلات الإجبارية والمشاكل المكتشفة (تدقيق الكود الحالي)

| الأولوية | الملف / الجزء | المشكلة المكتشفة | التعديل المطلوب |
| :--- | :--- | :--- | :--- |
| **حرج** | `src/app/api/orders/route.ts` | ملف `20261222000001_security_fixes.sql` يمنع تنفيذ `create_order_cod` عن `public, anon, authenticated` (مسموح فقط لـ `service_role`)، لكن `POST /api/orders` مازال يستعمل `createServerSupabaseClient()` (مفتاح `anon`). **في الإنتاج ستفشل جميع الطلبات.** | استخدام `createAdminSupabaseClient()` داخل `POST /api/orders` مع التحقق من وجود `SUPABASE_SERVICE_ROLE_KEY`. |
| **حرج** | `supabase/migrations/20261223000001_stock_quantities.sql` | يعيد تعريف دالة `update_order_status_with_stock` لكنه يفقد تجميع الكميات المكررة (`GROUP BY variant_id`) وصلاحيات `REVOKE/GRANT` الموجودة في `20261222000001_security_fixes.sql`. | دمج التعديلين في هجرة نظيفة تحافظ على `GROUP BY variant_id`، التحقق `stock >= v_item.quantity`، وصلاحيات `REVOKE/GRANT`. |
| **عالٍ** | `src/app/admin/page.tsx` و `src/app/api/orders/**` | تتحقق فقط من `userData.user` (أي مستخدم مسجل)، بدون التحقق من أن المستخدم موجود ونشط في جدول `admin_profiles`. | إنشاء دالة مساعدة في الخادم `requireAdmin()` واستعمالها في `/admin/page.tsx`، `GET /api/orders`، `PATCH /api/orders/[id]`، و `GET /api/orders/export`. |
| **عالٍ** | `src/app/api/orders/route.ts` | قد يعرض رسالة الخطأ الخام `error.message` القادمة من PostgreSQL مباشرة للمستخدم. | تحويل الأخطاء إلى رسائل واضحة حسب نوع الخطأ (نفاد مخزون، حد الطلبات، ولاية غير صالحة) وإرجاع خطأ عام للباقي (`500`). |
| **متوسط** | `next.config.ts` ومكونات الصور | الإعداد `images: { unoptimized: true }` مع استخدام وسوم `<img>` مباشرة. | تفعيل تحسين الصور أو ضغط الصور الكبيرة وتحويلها لصيغة WebP (مثل `knit-sweater.jpg` بحجم ~665 كيلوبايت). |
| **متوسط** | `src/components/admin/AdminDashboardClient.tsx` | ملف ضخم جداً (~70 كيلوبايت) يصعب صيانته وتطويره. | تقسيمه إلى مكونات فرعية حسب التبويب (`Overview`, `Products`, `Categories`, `Looks`, `Orders`, `Shipping`). |
| **متوسط** | `.env.local` و `src/lib/store-contact.ts` | بيانات التواصل العامة (`NEXT_PUBLIC_STORE_PHONE`, `EMAIL`, `INSTAGRAM`) ورابط الإنتاج `NEXT_PUBLIC_SITE_URL` يجب ضبطها قبل الإطلاق. | تعبئة القيم الحقيقية في `.env.local` وفي منصة الاستضافة (Vercel). |

---

## 7. مراحل استكمال المشروع (خطة العمل)

### المرحلة 1 — الإصلاحات الحرجة والأمان (أولوية قصوى)
- [ ] تعديل `src/app/api/orders/route.ts` لاستخدام `createAdminSupabaseClient()` في `POST /api/orders` وتحسين معالجة الأخطاء.
- [ ] تصحيح ودمج `supabase/migrations/20261223000001_stock_quantities.sql` مع الحفاظ على `GROUP BY variant_id` و `REVOKE/GRANT`.
- [ ] إضافة دالة `requireAdmin()` في الخادم لحماية `/admin/page.tsx` وجميع مسارات API الخاصة بالإدارة.
- [ ] إضافة حماية إضافية ضد الطلبات العشوائية (Rate Limiting حسب IP) بجانب الحماية الموجودة حسب رقم الهاتف في قاعدة البيانات.

### المرحلة 2 — إعداد قاعدة البيانات وبيئة Supabase
- [ ] تنفيذ ملفات Migrations بالترتيب الصحيح في Supabase (`initial_schema` ثم `security_fixes` ثم `stock_quantities` المصحح).
- [ ] تشغيل `supabase/seed-production.sql` (الولايات الـ 24 والفئات الأساسية) بدون بيانات تجريبية.
- [ ] إنشاء حساب المالك في Supabase Auth وإضافته في جدول `admin_profiles` بدور `'owner'`.
- [ ] اختبار صلاحيات التخزين في `jarbnii-media` (الرفع والتعديل للمديرين فقط).
- [ ] ضبط `.env.local` وتحديد خيار خصم المخزون `STOCK_DEDUCTION_MODE` (`on_create` أو `on_confirm`).

### المرحلة 3 — الميزات الناقصة لإكمال المشروع
- [ ] **صفحة تتبع الطلب (`/suivi`)** : بحث آمن برقم الطلب `JRB-YYYY-...` + رقم الهاتف.
- [ ] **الصفحات القانونية وصفحات النظام** : إضافة `/conditions-generales` (شروط التوصيل والإرجاع والتبديل)، صفحة `not-found.tsx` (404 مخصصة)، ومراجعة `/confidentialite`.
- [ ] **إشعارات الطلبات الجديدة** : إرسال تنبيه فوري للمالك (بريد إلكتروني / WhatsApp / Telegram) عند وصول طلب جديد.
- [ ] **إعادة هيكلة لوحة الإدارة** : تقسيم `AdminDashboardClient.tsx` إلى مكونات منظمة وسهلة الصيانة.
- [ ] **تحسين محركات البحث (SEO)** : إضافة `sitemap.ts`، `robots.ts`، وبيانات Meta ديناميكية لكل منتج (`generateMetadata`) مع Open Graph.
- [ ] **تطوير Jarbnii Look (اختياري متقدم)** : إضافة صور طبقات PNG شفافة لوضع `composite_2d` أو نماذج `.glb`/`.gltf` محسنة لوضع `model_3d`.

### المرحلة 4 — الاختبارات والأداء
- [ ] التحقق من نجاح `npm run lint` و `npm run build` دون أي أخطاء TypeScript أو ESLint.
- [ ] اختبار المسار الكامل: الكتالوج → المتغيرات → السلة → الطلب COD → لوحة الإدارة → تغيير الحالة → إلغاء/إرجاع (والتأكد من استرجاع المخزون بدقة).
- [ ] اختبار الواجهة العربية **RTL**، التجاوب على الهواتف (iOS/Android)، وحالات الخطأ (نفاد المخزون، مستخدم غير مدير).
- [ ] ضغط الصور الثقيلة داخل `public/images/` وتحويلها إلى WebP.

### المرحلة 5 — الرفع للإنتاج (Production)
- [ ] نشر المشروع على **Vercel** مع جميع متغيرات البيئة الخاصة بالإنتاج.
- [ ] ربط اسم النطاق (Domain) وتفعيل HTTPS.
- [ ] تحديث `NEXT_PUBLIC_SITE_URL` وإعدادات الروابط داخل **Supabase Auth → URL Configuration**.
- [ ] تنفيذ طلب تجريبي حقيقي ثم إلغاؤه للتأكد من سلامة الدورة الكاملة في الإنتاج.

---

## 8. معايير قبول المشروع (Definition of Done)
1. نجاح `npm run build` بدون أي أخطاء.
2. إنشاء طلب حقيقي بالدفع عند الاستلام يعمل عبر `service_role` ويثبت الأسعار ويحدث المخزون بشكل ذري.
3. منع أي مستخدم مسجل غير موجود في `admin_profiles` من الدخول إلى `/admin` أو مسارات API الإدارية.
4. عند إلغاء أو إرجاع أي طلب، يعود المخزون بدقة حتى لو تكرر نفس المتغير في أكثر من سطر.
5. عمل الواجهة بشكل سليم باللغات الثلاث (`FR`, `EN`, `AR` مع RTL) على الحاسوب والهاتف.
6. نشر بيانات التواصل الحقيقية والصفحات القانونية (`/confidentialite`, `/conditions-generales`).
