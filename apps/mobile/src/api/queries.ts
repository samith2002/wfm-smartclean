import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  type CreateAreaRequest,
  createAreaResponseSchema,
  createDepartmentResponseSchema,
  createPropertyResponseSchema,
  type DraftStatus,
  type EditDraftRequest,
  getAreaResponseSchema,
  getDraftResponseSchema,
  listAreasResponseSchema,
  listDepartmentsResponseSchema,
  listDraftsResponseSchema,
  listPropertiesResponseSchema,
  listWalkthroughsResponseSchema,
  type ReviewDraftRequest,
  reviewDraftResponseSchema,
  walkthroughResponseSchema,
  type WalkthroughStatus,
} from '@wfm/shared';

import { apiGet, apiPost, apiPut } from './client';

const seg = encodeURIComponent;

/** Cache keys, kept in one place so invalidation stays consistent. */
export const queryKeys = {
  properties: ['properties'] as const,
  departments: (propertyId: string) => ['properties', propertyId, 'departments'] as const,
  areas: (propertyId: string, departmentId: string) =>
    ['properties', propertyId, 'departments', departmentId, 'areas'] as const,
  area: (propertyId: string, areaId: string) =>
    ['properties', propertyId, 'areas', areaId] as const,
  walkthroughs: ['walkthroughs', 'list'] as const,
  walkthrough: (walkthroughId: string) => ['walkthroughs', 'detail', walkthroughId] as const,
  drafts: ['drafts'] as const,
  draftList: (status: DraftStatus | 'all') => ['drafts', 'list', status] as const,
  draft: (draftId: string) => ['drafts', 'detail', draftId] as const,
};

export function useProperties() {
  return useQuery({
    queryKey: queryKeys.properties,
    queryFn: ({ signal }) => apiGet('/v1/properties', listPropertiesResponseSchema, signal),
  });
}

export function useDepartments(propertyId: string) {
  return useQuery({
    queryKey: queryKeys.departments(propertyId),
    queryFn: ({ signal }) =>
      apiGet(
        `/v1/properties/${seg(propertyId)}/departments`,
        listDepartmentsResponseSchema,
        signal,
      ),
  });
}

export function useAreas(propertyId: string, departmentId: string) {
  return useQuery({
    queryKey: queryKeys.areas(propertyId, departmentId),
    queryFn: ({ signal }) =>
      apiGet(
        `/v1/properties/${seg(propertyId)}/departments/${seg(departmentId)}/areas`,
        listAreasResponseSchema,
        signal,
      ),
  });
}

export function useArea(propertyId: string, areaId: string) {
  return useQuery({
    queryKey: queryKeys.area(propertyId, areaId),
    queryFn: ({ signal }) =>
      apiGet(
        `/v1/properties/${seg(propertyId)}/areas/${seg(areaId)}`,
        getAreaResponseSchema,
        signal,
      ),
  });
}

const IN_PROGRESS: readonly WalkthroughStatus[] = ['awaiting_upload', 'transcribing', 'drafting'];
const POLL_INTERVAL_MS = 3000;

/** One walkthrough, re-fetched every few seconds until processing finishes or fails. */
export function useWalkthrough(walkthroughId: string) {
  return useQuery({
    queryKey: queryKeys.walkthrough(walkthroughId),
    queryFn: ({ signal }) =>
      apiGet(`/v1/walkthroughs/${seg(walkthroughId)}`, walkthroughResponseSchema, signal),
    staleTime: 0,
    refetchInterval: (query) => {
      const status = query.state.data?.walkthrough.status;
      return status === undefined || IN_PROGRESS.includes(status) ? POLL_INTERVAL_MS : false;
    },
  });
}

/** Recent walkthroughs, newest first. */
export function useWalkthroughs() {
  return useQuery({
    queryKey: queryKeys.walkthroughs,
    queryFn: ({ signal }) => apiGet('/v1/walkthroughs', listWalkthroughsResponseSchema, signal),
    staleTime: 0,
  });
}

export function useDrafts(status?: DraftStatus) {
  return useQuery({
    queryKey: queryKeys.draftList(status ?? 'all'),
    queryFn: ({ signal }) =>
      apiGet(
        status ? `/v1/drafts?status=${seg(status)}` : '/v1/drafts',
        listDraftsResponseSchema,
        signal,
      ),
    staleTime: 0,
  });
}

export function useDraft(draftId: string) {
  return useQuery({
    queryKey: queryKeys.draft(draftId),
    queryFn: ({ signal }) => apiGet(`/v1/drafts/${seg(draftId)}`, getDraftResponseSchema, signal),
    staleTime: 0,
  });
}

/** Publishes or rejects a draft, then refreshes everything whose status that changes. */
export function useReviewDraft(draftId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: ReviewDraftRequest) =>
      apiPost(`/v1/drafts/${seg(draftId)}/review`, reviewDraftResponseSchema, request),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.drafts }),
        queryClient.invalidateQueries({ queryKey: queryKeys.properties }),
      ]),
  });
}

/** Saves a manager's edits to a draft and puts the result straight into the cache. */
export function useEditDraft(draftId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: EditDraftRequest) =>
      apiPut(`/v1/drafts/${seg(draftId)}/content`, reviewDraftResponseSchema, request),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.drafts }),
  });
}

/** Every list of sites hangs off the properties key, so one invalidation refreshes them all. */
function useRefreshSites() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: queryKeys.properties });
}

export function useCreateProperty() {
  const refresh = useRefreshSites();
  return useMutation({
    mutationFn: (name: string) => apiPost('/v1/properties', createPropertyResponseSchema, { name }),
    onSuccess: refresh,
  });
}

export function useCreateDepartment(propertyId: string) {
  const refresh = useRefreshSites();
  return useMutation({
    mutationFn: (name: string) =>
      apiPost(`/v1/properties/${seg(propertyId)}/departments`, createDepartmentResponseSchema, {
        name,
      }),
    onSuccess: refresh,
  });
}

/** Saving an area waits for its task lines to be translated, which takes several seconds. */
const CREATE_AREA_TIMEOUT_MS = 60_000;

export function useCreateArea(propertyId: string, departmentId: string) {
  const refresh = useRefreshSites();
  return useMutation({
    mutationFn: (request: CreateAreaRequest) =>
      apiPost(
        `/v1/properties/${seg(propertyId)}/departments/${seg(departmentId)}/areas`,
        createAreaResponseSchema,
        request,
        CREATE_AREA_TIMEOUT_MS,
      ),
    onSuccess: refresh,
  });
}
