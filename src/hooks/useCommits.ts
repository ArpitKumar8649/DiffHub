import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

export function useCommits(branchId: string | undefined) {
  return useQuery({
    queryKey: ["commits", branchId],
    queryFn: () => api.getCommits(branchId!),
    enabled: !!branchId,
  });
}

export function useCommit(sha: string | null) {
  return useQuery({
    queryKey: ["commit", sha],
    queryFn: () => api.getCommit(sha!),
    enabled: !!sha,
  });
}

export function useCreateCommit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.createCommit,
    onSuccess: (commit) => {
      qc.invalidateQueries({ queryKey: ["commits", commit.branchId] });
      qc.invalidateQueries({ queryKey: ["branch-head", commit.branchId] });
      qc.invalidateQueries({ queryKey: ["dag"] }); // Keep DAG in sync
    },
  });
}
