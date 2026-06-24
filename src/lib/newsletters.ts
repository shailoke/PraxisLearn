export interface NewsletterSource {
  name: string;
  query: string;
}

export const NEWSLETTER_SOURCES: NewsletterSource[] = [
  { name: 'The Rundown AI', query: 'from:therundown.ai' },
  { name: 'TLDR AI', query: 'from:tldrnewsletter.com' },
  { name: 'Stratechery', query: 'from:stratechery.com' },
];
