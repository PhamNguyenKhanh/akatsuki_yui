export interface ProjectTemplateDTO {
  id: string;
  name: string;
  description: string | null;
  configuration: Record<string, unknown> | null;
  isActive: boolean;
  projectCount: number;
  createdAt: string;
  updatedAt: string;
}
