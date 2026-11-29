declare module 'virtual:embedded-goutoujunshi' {
  export interface EmbeddedSkillDoc {
    path: string;
    title: string;
    category: 'core' | 'knowledge' | 'practical';
    excerpt: string;
    sizeBytes: number;
    lineCount: number;
    content: string;
  }

  export const EMBEDDED_SKILL_DOCS: EmbeddedSkillDoc[];
}
