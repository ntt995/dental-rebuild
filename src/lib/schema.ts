/** JSON-LD builders mirroring the structured data the original site emits. */
import { CONTACT, LEGAL, SITE } from "../consts";

const ORG_ID = `${SITE.origin}/#organization`;
const WEBSITE_ID = `${SITE.origin}/#website`;

export function organizationSchema() {
  return {
    "@type": ["MedicalOrganization", "Dentist"],
    "@id": ORG_ID,
    name: SITE.name,
    legalName: SITE.legalName,
    url: SITE.origin,
    logo: `${SITE.origin}/images/202509-nha-khoa-saigon-nha-khoa-uy-tin-hcm.webp`,
    image: `${SITE.origin}/images/202509-nha-khoa-saigon-nha-khoa-uy-tin-hcm.webp`,
    description: SITE.tagline,
    telephone: CONTACT.phones[0],
    email: CONTACT.email,
    address: {
      "@type": "PostalAddress",
      streetAddress: CONTACT.street,
      addressLocality: CONTACT.ward,
      addressRegion: CONTACT.city,
      addressCountry: "VN",
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: CONTACT.geo.lat,
      longitude: CONTACT.geo.lng,
    },
    openingHours: CONTACT.openingHours,
    sameAs: [CONTACT.facebook],
    medicalSpecialty: "Dentistry",
    disambiguatingDescription: `${LEGAL.business}. ${LEGAL.license}`,
  };
}

export function websiteSchema() {
  return {
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    url: SITE.origin,
    name: SITE.name,
    inLanguage: "vi-VN",
    publisher: { "@id": ORG_ID },
  };
}

export function breadcrumbSchema(items: { name: string; url: string }[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: new URL(item.url, SITE.origin).href,
    })),
  };
}

export function serviceSchema(opts: {
  name: string;
  description?: string | null;
  url: string;
  image?: string | null;
}) {
  return {
    "@type": "Service",
    name: opts.name,
    serviceType: opts.name,
    description: opts.description ?? undefined,
    url: new URL(opts.url, SITE.origin).href,
    image: opts.image ? new URL(opts.image, SITE.origin).href : undefined,
    provider: { "@id": ORG_ID },
    areaServed: CONTACT.city,
  };
}

export function articleSchema(opts: {
  title: string;
  description?: string | null;
  url: string;
  image?: string | null;
  publishedAt?: string | null;
  updatedAt?: string | null;
  wordCount?: number;
}) {
  return {
    "@type": "Article",
    headline: opts.title,
    description: opts.description ?? undefined,
    url: new URL(opts.url, SITE.origin).href,
    image: opts.image ? new URL(opts.image, SITE.origin).href : undefined,
    datePublished: opts.publishedAt ?? undefined,
    dateModified: opts.updatedAt ?? opts.publishedAt ?? undefined,
    wordCount: opts.wordCount,
    inLanguage: "vi-VN",
    author: { "@id": ORG_ID },
    publisher: { "@id": ORG_ID },
    mainEntityOfPage: new URL(opts.url, SITE.origin).href,
  };
}
