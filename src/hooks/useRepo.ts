import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

export function useRepo(name: string) {
  return useQuery({
    queryKey: ["repo", name],
    queryFn: () => api.getRepo(name),
    retry: 1,
  });
}

export function useCreateRepo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => api.createRepo(name),
    onSuccess: (repo) => {
      qc.setQueryData(["repo", repo.name], repo);
    },
  });
}
