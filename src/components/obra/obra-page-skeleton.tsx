import { Skeleton } from "@/components/ui/skeleton";

export function ObraPageSkeleton() {
	return (
		<div className="min-h-[calc(100vh-4rem)]">
			<div className="mx-auto max-w-6xl px-6 py-10 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
				<div className="flex items-center justify-between">
					<Skeleton className="h-5 w-20 rounded-none" />
					<Skeleton className="h-8 w-24 rounded-none" />
				</div>

				<div className="border border-border bg-card p-6 space-y-8">
					<div className="flex items-start gap-6">
						<Skeleton className="h-40 w-28 rounded-none shrink-0" />
						<div className="space-y-3 min-w-0 flex-1">
							<div className="flex gap-2">
								<Skeleton className="h-5 w-16 rounded-none" />
								<Skeleton className="h-5 w-20 rounded-none" />
							</div>
							<Skeleton className="h-10 w-3/5 rounded-none" />
							<Skeleton className="h-4 w-2/5 rounded-none" />
						</div>
					</div>

					<div className="border border-border bg-background px-5 py-4 space-y-3">
						<div className="flex items-center justify-between">
							<Skeleton className="h-4 w-24 rounded-none" />
							<Skeleton className="h-3 w-40 rounded-none" />
						</div>
						<div className="grid gap-2 sm:grid-cols-2">
							{["t1", "t2", "t3", "t4"].map((key) => (
								<Skeleton key={key} className="h-4 w-full rounded-none" />
							))}
						</div>
					</div>

					<div className="border border-border bg-card p-5 space-y-4">
						<Skeleton className="h-4 w-20 rounded-none" />
						<Skeleton className="h-6 w-32 rounded-none" />
						<div className="flex items-center gap-3">
							<Skeleton className="h-9 w-9 rounded-none" />
							<Skeleton className="h-4 flex-1 rounded-none" />
							<Skeleton className="h-9 w-9 rounded-none" />
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}
