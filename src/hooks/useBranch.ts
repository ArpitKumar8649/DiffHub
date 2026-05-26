import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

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
  });
}
