import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { CreateBranchPayload } from "@/lib/types";

export function useBranches(repoId: string | undefined) {
  return useQuery({
    queryKey: ["branches", repoId],
    queryFn: () => api.getBranches(repoId!),
    enabled: !!repoId,
  });
}

export function useBranchHead(branchId: string | undefined) {
  return useQuery({
    queryKey: ["branch-head", branchId],
    queryFn: () => api.getBranchHead(branchId!),
    enabled: !!branchId,
    // Don't refetch on window focus — editor content is local state
    refetchOnWindowFocus: false,
  });
}

export function useCreateBranch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateBranchPayload) => api.createBranch(payload),
    onSuccess: (branch) => {
      qc.invalidateQueries({ queryKey: ["branches", branch.repoId] });
      qc.invalidateQueries({ queryKey: ["dag"] });
    },
  });
}

export function useDeleteBranch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (branchId: string) => api.deleteBranch(branchId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["branches"] });
      qc.invalidateQueries({ queryKey: ["dag"] });
    },
  });
}

export function useDAG(repoName: string | undefined) {
  return useQuery({
    queryKey: ["dag", repoName],
    queryFn: () => api.getDAG(repoName!),
    enabled: !!repoName,
    // Refetch every 5 seconds to pick up commits from other branches
    refetchInterval: 5000,
  });
}
