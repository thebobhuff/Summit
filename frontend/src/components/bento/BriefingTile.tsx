'use client';

import { BentoCard } from './BentoCard';
import { Sparkles } from 'lucide-react';

interface BriefingTileProps {
  greeting: string;
  summary: string;
  isLoading?: boolean;
}

export function BriefingTile({ greeting, summary, isLoading }: BriefingTileProps) {
  if (isLoading) {
    return (
      <BentoCard colSpan={2} variant="primary">
        <div className="flex flex-col gap-4">
          <div className="h-8 w-48 animate-pulse rounded bg-primary-foreground/20" />
          <div className="h-4 w-full animate-pulse rounded bg-primary-foreground/20" />
          <div className="h-4 w-3/4 animate-pulse rounded bg-primary-foreground/20" />
        </div>
      </BentoCard>
    );
  }

  return (
    <BentoCard colSpan={2} variant="primary">
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-6 w-6 text-accent" />
          <h2 className="text-2xl font-bold text-primary-foreground">{greeting}</h2>
        </div>
        <p className="text-lg text-primary-foreground/90">{summary}</p>
      </div>
    </BentoCard>
  );
}
