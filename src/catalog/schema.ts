export type SubjectCategory = 'Principale' | 'Annexe';

export type ChapterStatus = 'draft' | 'published';

export type TextResourceKey = 'cours' | 'fiche' | 'proofsOfMethod';

export type ChapterResourceKey =
  | TextResourceKey
  | 'interactiveId'
  | 'ankiUrl'
  | 'pdfUrl';

export type FilterableResourceType =
  | 'ankiUrl'
  | 'pdfUrl'
  | 'fiche'
  | 'proofsOfMethod'
  | 'interactiveId';

export interface ContentSection {
  id: string;
  title: string;
  level?: 2 | 3;
  content: string;
}

export interface TextResource {
  sections: ContentSection[];
}

export interface ChapterResources {
  cours?: TextResource;
  fiche?: TextResource;
  proofsOfMethod?: TextResource;
  interactiveId?: string;
  ankiUrl?: string;
  pdfUrl?: string;
}

export interface Chapter {
  slug: string;
  title: string;
  theme?: string;
  keywords?: string[];
  status?: ChapterStatus;
  updatedAt: string;
  sortOrder?: number;
  resources: ChapterResources;
}

export interface Subject {
  slug: string;
  name: string;
  category: SubjectCategory;
  description?: string;
  sortOrder?: number;
  themeOrder?: string[];
  chapters: Chapter[];
}

export interface Catalog {
  subjects: Subject[];
}

export interface ChapterWithSubject {
  subjectSlug: string;
  subjectName: string;
  subjectCategory: SubjectCategory;
  chapter: Chapter;
}

export interface ThemeGroup {
  name: string;
  chapters: Chapter[];
}

export interface GroupedSubjectChapters {
  ungrouped: Chapter[];
  themes: ThemeGroup[];
}

export interface ResourceBadge {
  key: ChapterResourceKey;
  label: string;
}
