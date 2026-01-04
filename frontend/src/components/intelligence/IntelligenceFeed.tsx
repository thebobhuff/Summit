'use client';

import { useState } from 'react';
import { Loader2, RefreshCw, Filter, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { InsightCard } from './InsightCard';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuCheckboxItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface FeedItem {
  type: 'pattern' | 'alert' | 'opportunity' | 'risk' | 'insight' | 'news';
  priority: 'high' | 'medium' | 'low';
  title: string;
  description: string;
  action_items?: string[];
  relevance?: string;
  category?: string;
  timestamp?: string;
}

interface IntelligenceFeedProps {
  items: FeedItem[];
  isLoading?: boolean;
  summary?: string;
  attentionNeeded?: string[];
  trendingTopics?: string[];
  onRefresh?: () => void;
  onItemAction?: (item: FeedItem) => void;
  onItemDismiss?: (item: FeedItem) => void;
}

export function IntelligenceFeed({
  items,
  isLoading = false,
  summary,
  attentionNeeded = [],
  trendingTopics = [],
  onRefresh,
  onItemAction,
  onItemDismiss,
}: IntelligenceFeedProps) {
  const [filters, setFilters] = useState<{
    types: string[];
    priorities: string[];
  }>({
    types: [],
    priorities: [],
  });

  const allTypes = ['insight', 'alert', 'opportunity', 'risk', 'pattern', 'news'];
  const allPriorities = ['high', 'medium', 'low'];

  const filteredItems = items.filter((item) => {
    if (filters.types.length > 0 && !filters.types.includes(item.type)) {
      return false;
    }
    if (filters.priorities.length > 0 && !filters.priorities.includes(item.priority)) {
      return false;
    }
    return true;
  });

  const toggleFilter = (category: 'types' | 'priorities', value: string) => {
    setFilters((prev) => {
      const current = prev[category];
      const updated = current.includes(value)
        ? current.filter((v) => v !== value)
        : [...current, value];
      return { ...prev, [category]: updated };
    });
  };

  return (
    <div className="space-y-4">
      {/* Header with summary and controls */}
      <div className="flex items-start justify-between">
        <div className="flex-1">
          {summary && (
            <div className="bg-primary/10 rounded-lg p-4 mb-4">
              <div className="flex items-center gap-2 mb-2">
                <Sparkles className="h-5 w-5 text-primary" />
                <h3 className="font-semibold text-primary">Intelligence Summary</h3>
              </div>
              <p className="text-sm text-primary/80">{summary}</p>
            </div>
          )}

          {attentionNeeded.length > 0 && (
            <div className="bg-accent/10 rounded-lg p-3 mb-4">
              <p className="text-xs font-medium text-accent-foreground mb-2">Needs Your Attention:</p>
              <div className="flex flex-wrap gap-2">
                {attentionNeeded.map((item, index) => (
                  <Badge
                    key={index}
                    variant="outline"
                    className="bg-background border-accent/20 text-accent-foreground"
                  >
                    {item}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Filter and refresh controls */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm">
                <Filter className="h-4 w-4 mr-1" />
                Filter
                {(filters.types.length > 0 || filters.priorities.length > 0) && (
                  <Badge variant="secondary" className="ml-2 text-xs">
                    {filters.types.length + filters.priorities.length}
                  </Badge>
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-48">
              <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">Type</div>
              {allTypes.map((type) => (
                <DropdownMenuCheckboxItem
                  key={type}
                  checked={filters.types.includes(type)}
                  onCheckedChange={() => toggleFilter('types', type)}
                >
                  {type.charAt(0).toUpperCase() + type.slice(1)}
                </DropdownMenuCheckboxItem>
              ))}
              <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground mt-2">Priority</div>
              {allPriorities.map((priority) => (
                <DropdownMenuCheckboxItem
                  key={priority}
                  checked={filters.priorities.includes(priority)}
                  onCheckedChange={() => toggleFilter('priorities', priority)}
                >
                  {priority.charAt(0).toUpperCase() + priority.slice(1)}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          {(filters.types.length > 0 || filters.priorities.length > 0) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setFilters({ types: [], priorities: [] })}
            >
              Clear filters
            </Button>
          )}
        </div>

        {onRefresh && (
          <Button variant="outline" size="sm" onClick={onRefresh} disabled={isLoading}>
            <RefreshCw className={`h-4 w-4 mr-1 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        )}
      </div>

      {/* Trending topics */}
      {trendingTopics.length > 0 && (
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-muted-foreground">Trending:</span>
          {trendingTopics.map((topic, index) => (
            <Badge key={index} variant="secondary" className="text-xs">
              {topic}
            </Badge>
          ))}
        </div>
      )}

      {/* Feed items */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="text-center py-12">
          <Sparkles className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
          <p className="text-muted-foreground">
            {items.length === 0
              ? 'No insights available yet. Check back later!'
              : 'No items match your filters.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredItems.map((item, index) => (
            <InsightCard
              key={index}
              type={item.type}
              title={item.title}
              description={item.description}
              priority={item.priority}
              actionItems={item.action_items}
              relevance={item.relevance}
              category={item.category}
              timestamp={item.timestamp}
              onAction={onItemAction ? () => onItemAction(item) : undefined}
              onDismiss={onItemDismiss ? () => onItemDismiss(item) : undefined}
            />
          ))}
        </div>
      )}
    </div>
  );
}
