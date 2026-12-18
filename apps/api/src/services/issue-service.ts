import type {
  CreateIssueResponse,
  Issue,
  IssueStatus,
  IssueSummary,
  ListIssuesResponse,
  PhotoContentType,
  ResolveIssueResponse,
  createIssueRequestSchema,
} from '@wfm/shared';
import type { z } from 'zod';

import { NotFoundError } from '../http/errors';
import type { IssueRepository } from '../repositories/issue-repository';
import type { PropertyRepository } from '../repositories/property-repository';
import type { MediaStorage } from '../storage/media-storage';

const PHOTO_EXTENSIONS: Record<PhotoContentType, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/heic': 'heic',
  'image/webp': 'webp',
};

type CreateIssueInput = z.output<typeof createIssueRequestSchema>;

export type IssueServiceDependencies = Readonly<{
  properties: PropertyRepository;
  issues: IssueRepository;
  media: MediaStorage;
  now: () => Date;
  newId: () => string;
}>;

/** Problem reports: a worker raises one from an area, a supervisor or manager closes it. */
export class IssueService {
  constructor(private readonly deps: IssueServiceDependencies) {}

  async create(request: CreateIssueInput): Promise<CreateIssueResponse> {
    const area = await this.deps.properties.getArea(request.propertyId, request.areaId);
    if (!area) throw new NotFoundError('Area');

    const id = this.deps.newId();
    const issue: Issue = {
      id,
      propertyId: area.propertyId,
      departmentId: area.departmentId,
      areaId: area.id,
      status: 'open',
      note: request.note,
      photo: request.photo
        ? {
            objectPath: `issues/${id}/photo.${PHOTO_EXTENSIONS[request.photo.contentType]}`,
            contentType: request.photo.contentType,
            sizeBytes: request.photo.sizeBytes,
          }
        : null,
      createdAt: this.deps.now().toISOString(),
      resolvedAt: null,
    };
    const photoUploadUrl = issue.photo
      ? await this.deps.media.createUploadSession(issue.photo)
      : null;
    await this.deps.issues.create(issue);
    const summary = await this.summarise(issue);
    if (!summary) throw new NotFoundError('Area');
    return { issue: summary, photoUploadUrl };
  }

  async list(status?: IssueStatus): Promise<ListIssuesResponse> {
    const issues = await this.deps.issues.list(status === undefined ? {} : { status });
    const summaries = await Promise.all(issues.map((issue) => this.summarise(issue)));
    return { issues: summaries.filter((summary) => summary !== null) };
  }

  /** Closes a report. Closing one that is already closed changes nothing. */
  async resolve(issueId: string): Promise<ResolveIssueResponse> {
    const issue = await this.require(issueId);
    const resolved: Issue =
      issue.status === 'resolved'
        ? issue
        : { ...issue, status: 'resolved', resolvedAt: this.deps.now().toISOString() };
    if (resolved !== issue) await this.deps.issues.save(resolved);
    const summary = await this.summarise(resolved);
    if (!summary) throw new NotFoundError('Area');
    return { issue: summary };
  }

  /** The bytes of the report's photo. */
  async getPhoto(issueId: string): Promise<{ bytes: Uint8Array; contentType: PhotoContentType }> {
    const issue = await this.require(issueId);
    const bytes = issue.photo ? await this.deps.media.download(issue.photo.objectPath) : null;
    if (!issue.photo || !bytes) throw new NotFoundError('Photo');
    return { bytes, contentType: issue.photo.contentType };
  }

  /** Adds the names a list needs. An issue whose area has since been removed is left out. */
  private async summarise(issue: Issue): Promise<IssueSummary | null> {
    const { properties, media } = this.deps;
    const [property, area, photoSize] = await Promise.all([
      properties.getProperty(issue.propertyId),
      properties.getArea(issue.propertyId, issue.areaId),
      issue.photo ? media.getObjectSize(issue.photo.objectPath) : Promise.resolve(null),
    ]);
    if (!property || !area) return null;
    const department = await properties.getDepartment(issue.propertyId, area.departmentId);
    if (!department) return null;
    const { photo: _photo, ...rest } = issue;
    return {
      ...rest,
      // A photo that never finished uploading is treated as absent.
      hasPhoto: photoSize !== null,
      propertyName: property.name,
      departmentName: department.name,
      areaName: area.name,
    };
  }

  private async require(issueId: string): Promise<Issue> {
    const issue = await this.deps.issues.get(issueId);
    if (!issue) throw new NotFoundError('Issue');
    return issue;
  }
}
