/**
 * Content of the public pages that repeats (steps, features, FAQ, About). Edit the lists here; the
 * text itself is in src/contexts/language/translations/{id,en}.ts under `landing.*`, `faqPage.*`
 * and `aboutPage.*`.
 * Every claim must match what the product really does: check the code before adding one.
 */
import {
  Building2,
  Download,
  Hash,
  Layers,
  Link2,
  Mail,
  PenTool,
  QrCode,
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

/** "How it works": a real sequence, so it is numbered on the page. */
export const steps: TextItem[] = [
  { title: "landing.how.upload.title", body: "landing.how.upload.body" },
  { title: "landing.how.layout.title", body: "landing.how.layout.body" },
  { title: "landing.how.import.title", body: "landing.how.import.body" },
  { title: "landing.how.issue.title", body: "landing.how.issue.body" },
];

export interface IconItem {
  icon: LucideIcon;
  text: TranslationKey;
}

/** Ways anyone can check a certificate (section "Cek keaslian"). */
export const verifyMethods: IconItem[] = [
  { icon: Hash, text: "landing.check.byNumber" },
  { icon: QrCode, text: "landing.check.byQr" },
  { icon: Link2, text: "landing.check.byLink" },
];

export interface Feature extends TextItem {
  icon: LucideIcon;
}

/** What an issuing team gets (section "Fitur"). */
export const features: Feature[] = [
  {
    icon: Building2,
    title: "landing.features.tenants.title",
    body: "landing.features.tenants.body",
  },
  { icon: UsersRound, title: "landing.features.team.title", body: "landing.features.team.body" },
  { icon: PenTool, title: "landing.features.editor.title", body: "landing.features.editor.body" },
  { icon: Layers, title: "landing.features.bulk.title", body: "landing.features.bulk.body" },
  { icon: Mail, title: "landing.features.email.title", body: "landing.features.email.body" },
  { icon: Download, title: "landing.features.export.title", body: "landing.features.export.body" },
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
  /** Anchor of the group on /faq, e.g. /faq#penerima. */
  id: string;
  title: TranslationKey;
  items: Faq[];
}

/** Every question on /faq, by audience. The landing questions are reused, not duplicated. */
export const faqGroups: FaqGroup[] = [
  {
    id: "penerima",
    title: "faqPage.group.recipients",
    items: [
      { question: "landing.faq.account.q", answer: "landing.faq.account.a" },
      { question: "faqPage.how.q", answer: "faqPage.how.a" },
      { question: "landing.faq.download.q", answer: "landing.faq.download.a" },
      { question: "faqPage.notFound.q", answer: "faqPage.notFound.a" },
      { question: "faqPage.expired.q", answer: "faqPage.expired.a" },
    ],
  },
  {
    id: "penerbit",
    title: "faqPage.group.issuers",
    items: [
      { question: "landing.faq.design.q", answer: "landing.faq.design.a" },
      { question: "landing.faq.import.q", answer: "landing.faq.import.a" },
      { question: "faqPage.email.q", answer: "faqPage.email.a" },
      { question: "landing.faq.orgs.q", answer: "landing.faq.orgs.a" },
      { question: "faqPage.roles.q", answer: "faqPage.roles.a" },
    ],
  },
  {
    id: "akun",
    title: "faqPage.group.account",
    items: [
      { question: "faqPage.public.q", answer: "faqPage.public.a" },
      { question: "faqPage.password.q", answer: "faqPage.password.a" },
      { question: "faqPage.language.q", answer: "faqPage.language.a" },
    ],
  },
];

/** How Certify is built to be trusted (/about). Each line is enforced in code or the database. */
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

/** What organizations issue with it, as named in the product itself. */
export const useCases: TranslationKey[] = [
  "aboutPage.useCase.training",
  "aboutPage.useCase.internship",
  "aboutPage.useCase.visit",
  "aboutPage.useCase.mou",
];
