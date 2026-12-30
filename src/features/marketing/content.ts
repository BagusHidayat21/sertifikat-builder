/**
 * Content of the public pages that repeats (steps, features, FAQ, About). Edit the lists here; the
 * text itself is in src/contexts/language/translations/{id,en}.ts under `landing.*`, `faqPage.*`
 * and `aboutPage.*`.
 * Every claim must match what the product really does: check the code before adding one.
 */
import {
  BadgeCheck,
  Building2,
  FileDown,
  FileSpreadsheet,
  Hash,
  Languages,
  Layers,
  Link2,
  Mail,
  PenTool,
  QrCode,
  ScanSearch,
  Send,
  SlidersHorizontal,
  Upload,
  UserRoundCheck,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import type { TranslationKey } from "@/contexts/language/config";

/** Rows of the example participant file shown next to the certificate in the hero. Fictional. */
export interface SpecimenRow {
  name: string;
  email: string;
  number: string;
}

export const specimenRows: SpecimenRow[] = [
  { name: "Rina Wulandari", email: "rina.w@example.com", number: "LPC/K3/2026/0141" },
  { name: "Ahmad Fauzan", email: "fauzan@example.com", number: "LPC/K3/2026/0142" },
  { name: "Dewi Kartika Sari", email: "dewi.ks@example.com", number: "LPC/K3/2026/0143" },
  { name: "Yohanes Pratama", email: "yohanes.p@example.com", number: "LPC/K3/2026/0144" },
  { name: "Putu Ayu Lestari", email: "putu.ayu@example.com", number: "LPC/K3/2026/0145" },
];

export interface TextItem {
  title: TranslationKey;
  body: TranslationKey;
}

export type HowItWorksStepId = "upload" | "layout" | "import" | "issue";

export interface HowItWorksStep extends TextItem {
  id: HowItWorksStepId;
  anchor: string;
  number: string;
  icon: LucideIcon;
  image: string;
  imageAlt: TranslationKey;
  routeLabel: string;
  tags: [TranslationKey, TranslationKey];
}

/** "How it works": a real sequence, so it is numbered on the page. */
export const steps: HowItWorksStep[] = [
  {
    id: "upload",
    anchor: "how-step-1",
    number: "01",
    icon: Upload,
    image: "/how-it-works/upload-design.webp",
    imageAlt: "landing.how.upload.imageAlt",
    routeLabel: "certivo.cloud/org/templates",
    tags: ["landing.how.upload.tag1", "landing.how.upload.tag2"],
    title: "landing.how.upload.title",
    body: "landing.how.upload.body",
  },
  {
    id: "layout",
    anchor: "how-step-2",
    number: "02",
    icon: SlidersHorizontal,
    image: "/how-it-works/place-fields.webp",
    imageAlt: "landing.how.layout.imageAlt",
    routeLabel: "certivo.cloud/org/templates/editor",
    tags: ["landing.how.layout.tag1", "landing.how.layout.tag2"],
    title: "landing.how.layout.title",
    body: "landing.how.layout.body",
  },
  {
    id: "import",
    anchor: "how-step-3",
    number: "03",
    icon: FileSpreadsheet,
    image: "/how-it-works/import-participants.webp",
    imageAlt: "landing.how.import.imageAlt",
    routeLabel: "certivo.cloud/org/issuance/new",
    tags: ["landing.how.import.tag1", "landing.how.import.tag2"],
    title: "landing.how.import.title",
    body: "landing.how.import.body",
  },
  {
    id: "issue",
    anchor: "how-step-4",
    number: "04",
    icon: Send,
    image: "/how-it-works/issue-send.webp",
    imageAlt: "landing.how.issue.imageAlt",
    routeLabel: "certivo.cloud/org/certificates",
    tags: ["landing.how.issue.tag1", "landing.how.issue.tag2"],
    title: "landing.how.issue.title",
    body: "landing.how.issue.body",
  },
];

export interface IconItem {
  icon: LucideIcon;
  text: TranslationKey;
}

export interface VerifyMethodItem {
  id: "number" | "qr" | "link";
  step: string;
  icon: LucideIcon;
  title: TranslationKey;
  text: TranslationKey;
}

/** Ways anyone can check a certificate (section "Cek keaslian"). */
export const verifyMethods: VerifyMethodItem[] = [
  {
    id: "number",
    step: "01",
    icon: Hash,
    title: "searchPage.guide.number.title",
    text: "landing.check.byNumber",
  },
  {
    id: "qr",
    step: "02",
    icon: QrCode,
    title: "searchPage.guide.qr.title",
    text: "landing.check.byQr",
  },
  {
    id: "link",
    step: "03",
    icon: Link2,
    title: "searchPage.guide.link.title",
    text: "landing.check.byLink",
  },
];

export interface Feature extends TextItem {
  icon: LucideIcon;
}

/** Short facts under the hero. Each one is true of every certificate, no numbers. */
export const proofPoints: IconItem[] = [
  { icon: QrCode, text: "landing.proof.qr" },
  { icon: FileDown, text: "landing.proof.files" },
  { icon: Languages, text: "landing.proof.languages" },
];

/** Tabs of the "features" section. `id` picks the picture drawn next to the text. */
export type FeatureTabId = "editor" | "import" | "generate" | "email" | "team";

export interface FeatureTab {
  id: FeatureTabId;
  icon: LucideIcon;
  tab: TranslationKey;
  title: TranslationKey;
  body: TranslationKey;
  points: [TranslationKey, TranslationKey, TranslationKey];
  screenshot: string;
  screenshotAlt: TranslationKey;
  routeLabel: string;
  steps: [TranslationKey, TranslationKey, TranslationKey];
}

export const featureTabs: FeatureTab[] = [
  {
    id: "editor",
    icon: PenTool,
    tab: "landing.tabs.editor.tab",
    title: "landing.tabs.editor.title",
    body: "landing.tabs.editor.body",
    points: [
      "landing.tabs.editor.point1",
      "landing.tabs.editor.point2",
      "landing.tabs.editor.point3",
    ],
    screenshot: "/features/editor.webp",
    screenshotAlt: "landing.tabs.editor.imageAlt",
    routeLabel: "certivo.cloud/org/templates/editor",
    steps: [
      "landing.tabs.editor.step1",
      "landing.tabs.editor.step2",
      "landing.tabs.editor.step3",
    ],
  },
  {
    id: "import",
    icon: FileSpreadsheet,
    tab: "landing.tabs.import.tab",
    title: "landing.tabs.import.title",
    body: "landing.tabs.import.body",
    points: [
      "landing.tabs.import.point1",
      "landing.tabs.import.point2",
      "landing.tabs.import.point3",
    ],
    screenshot: "/features/import.webp",
    screenshotAlt: "landing.tabs.import.imageAlt",
    routeLabel: "certivo.cloud/org/issuance/new",
    steps: [
      "landing.tabs.import.step1",
      "landing.tabs.import.step2",
      "landing.tabs.import.step3",
    ],
  },
  {
    id: "generate",
    icon: Layers,
    tab: "landing.tabs.generate.tab",
    title: "landing.tabs.generate.title",
    body: "landing.tabs.generate.body",
    points: [
      "landing.tabs.generate.point1",
      "landing.tabs.generate.point2",
      "landing.tabs.generate.point3",
    ],
    screenshot: "/features/generate.webp",
    screenshotAlt: "landing.tabs.generate.imageAlt",
    routeLabel: "certivo.cloud/org/issuance",
    steps: [
      "landing.tabs.generate.step1",
      "landing.tabs.generate.step2",
      "landing.tabs.generate.step3",
    ],
  },
  {
    id: "email",
    icon: Mail,
    tab: "landing.tabs.email.tab",
    title: "landing.tabs.email.title",
    body: "landing.tabs.email.body",
    points: ["landing.tabs.email.point1", "landing.tabs.email.point2", "landing.tabs.email.point3"],
    screenshot: "/features/email.webp",
    screenshotAlt: "landing.tabs.email.imageAlt",
    routeLabel: "certivo.cloud/org/certificates",
    steps: [
      "landing.tabs.email.step1",
      "landing.tabs.email.step2",
      "landing.tabs.email.step3",
    ],
  },
  {
    id: "team",
    icon: UsersRound,
    tab: "landing.tabs.team.tab",
    title: "landing.tabs.team.title",
    body: "landing.tabs.team.body",
    points: ["landing.tabs.team.point1", "landing.tabs.team.point2", "landing.tabs.team.point3"],
    screenshot: "/features/team.webp",
    screenshotAlt: "landing.tabs.team.imageAlt",
    routeLabel: "certivo.cloud/org/team",
    steps: [
      "landing.tabs.team.step1",
      "landing.tabs.team.step2",
      "landing.tabs.team.step3",
    ],
  },
];

export type UseCaseId = "training" | "internship" | "visit" | "mou" | "letter";

/** Document kinds, as in the template category list of the dashboard. */
export interface UseCase extends TextItem {
  id: UseCaseId;
  number: string;
  /** Title printed on the small sample document. */
  sample: TranslationKey;
  orientation: "landscape" | "portrait";
  image: string;
  imageAlt: TranslationKey;
}

export const useCases: UseCase[] = [
  {
    id: "training",
    number: "01",
    title: "landing.uses.training.title",
    body: "landing.uses.training.body",
    sample: "landing.uses.sampleTitle.training",
    orientation: "landscape",
    image: "/use-cases/training.webp",
    imageAlt: "landing.uses.training.imageAlt",
  },
  {
    id: "internship",
    number: "02",
    title: "landing.uses.internship.title",
    body: "landing.uses.internship.body",
    sample: "landing.uses.sampleTitle.internship",
    orientation: "landscape",
    image: "/use-cases/internship.webp",
    imageAlt: "landing.uses.internship.imageAlt",
  },
  {
    id: "visit",
    number: "03",
    title: "landing.uses.visit.title",
    body: "landing.uses.visit.body",
    sample: "landing.uses.sampleTitle.visit",
    orientation: "landscape",
    image: "/use-cases/visit.webp",
    imageAlt: "landing.uses.visit.imageAlt",
  },
  {
    id: "mou",
    number: "04",
    title: "landing.uses.mou.title",
    body: "landing.uses.mou.body",
    sample: "landing.uses.sampleTitle.mou",
    orientation: "portrait",
    image: "/use-cases/mou.webp",
    imageAlt: "landing.uses.mou.imageAlt",
  },
  {
    id: "letter",
    number: "05",
    title: "landing.uses.letter.title",
    body: "landing.uses.letter.body",
    sample: "landing.uses.sampleTitle.letter",
    orientation: "portrait",
    image: "/use-cases/letter.webp",
    imageAlt: "landing.uses.letter.imageAlt",
  },
];

export interface Faq {
  question: TranslationKey;
  answer: TranslationKey;
}

/** Short FAQ on the landing page; the full list is on /faq. */
export const faqs: Faq[] = [
  { question: "landing.faq.account.q", answer: "landing.faq.account.a" },
  { question: "landing.faq.design.q", answer: "landing.faq.design.a" },
  { question: "landing.faq.import.q", answer: "landing.faq.import.a" },
  { question: "landing.faq.download.q", answer: "landing.faq.download.a" },
  { question: "landing.faq.orgs.q", answer: "landing.faq.orgs.a" },
];

export interface FaqGroup {
  /** Anchor of the group on /faq, e.g. /faq#recipients. */
  id: string;
  icon: LucideIcon;
  title: TranslationKey;
  /** One line under the title on the group card. */
  intro: TranslationKey;
  items: Faq[];
}

/** Every question on /faq, by audience. The landing questions are reused, not duplicated. */
export const faqGroups: FaqGroup[] = [
  {
    id: "recipients",
    icon: UserRoundCheck,
    title: "faqPage.group.recipients",
    intro: "faqPage.group.recipients.intro",
    items: [
      { question: "landing.faq.account.q", answer: "landing.faq.account.a" },
      { question: "faqPage.how.q", answer: "faqPage.how.a" },
      { question: "landing.faq.download.q", answer: "landing.faq.download.a" },
      { question: "faqPage.notFound.q", answer: "faqPage.notFound.a" },
      { question: "faqPage.expired.q", answer: "faqPage.expired.a" },
    ],
  },
  {
    id: "issuers",
    icon: Building2,
    title: "faqPage.group.issuers",
    intro: "faqPage.group.issuers.intro",
    items: [
      { question: "landing.faq.design.q", answer: "landing.faq.design.a" },
      { question: "landing.faq.import.q", answer: "landing.faq.import.a" },
      { question: "faqPage.email.q", answer: "faqPage.email.a" },
      { question: "landing.faq.orgs.q", answer: "landing.faq.orgs.a" },
      { question: "faqPage.roles.q", answer: "faqPage.roles.a" },
    ],
  },
  {
    id: "account",
    icon: BadgeCheck,
    title: "faqPage.group.account",
    intro: "faqPage.group.account.intro",
    items: [
      { question: "faqPage.public.q", answer: "faqPage.public.a" },
      { question: "faqPage.password.q", answer: "faqPage.password.a" },
      { question: "faqPage.language.q", answer: "faqPage.language.a" },
    ],
  },
];

/** How Certivo is built to be trusted (/about). Each line is enforced in code or the database. */
export const aboutPrinciples: Feature[] = [
  {
    icon: QrCode,
    title: "aboutPage.principle.check.title",
    body: "aboutPage.principle.check.body",
  },
  {
    icon: UsersRound,
    title: "aboutPage.principle.privacy.title",
    body: "aboutPage.principle.privacy.body",
  },
  {
    icon: Building2,
    title: "aboutPage.principle.control.title",
    body: "aboutPage.principle.control.body",
  },
];

/** /about story: the problem in two chapters, then the answer. */
export const aboutStory: Feature[] = [
  {
    icon: Layers,
    title: "aboutPage.story.one.title",
    body: "aboutPage.story.one.body",
  },
  {
    icon: PenTool,
    title: "aboutPage.story.two.title",
    body: "aboutPage.story.two.body",
  },
  {
    icon: BadgeCheck,
    title: "aboutPage.story.three.title",
    body: "aboutPage.story.three.body",
  },
];

export interface Audience extends Feature {
  link: TranslationKey;
  href: "/register" | "/search";
}

/** /about: the three kinds of people who use Certivo. */
export const audiences: Audience[] = [
  {
    icon: Building2,
    title: "aboutPage.audience.issuers.title",
    body: "aboutPage.audience.issuers.body",
    link: "aboutPage.audience.issuers.link",
    href: "/register",
  },
  {
    icon: UserRoundCheck,
    title: "aboutPage.audience.recipients.title",
    body: "aboutPage.audience.recipients.body",
    link: "aboutPage.audience.recipients.link",
    href: "/search",
  },
  {
    icon: ScanSearch,
    title: "aboutPage.audience.checkers.title",
    body: "aboutPage.audience.checkers.body",
    link: "aboutPage.audience.checkers.link",
    href: "/search",
  },
];
