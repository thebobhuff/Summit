'use client';

import {
  Lightbulb,
  AlertTriangle,
  TrendingUp,
  Shield,
  ChevronRight,
  CheckCircle2,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface InsightCardProps {
  type: 'pattern' | 'alert' | 'opportunity' | 'risk' | 'insight' | 'news';
  title: string;
  description: string;
  priority?: 'high' | 'medium' | 'low';
  actionItems?: string[];
  relatedEntities?: string[];
  relevance?: string;
  category?: string;
  timestamp?: string;
  onAction?: () => void;
  onDismiss?: () => void;
}

const typeConfig = {
  pattern: {
    icon: TrendingUp,
    color: 'text-primary',
    bg: 'bg-primary/10',
    border: 'border-primary/20',
  },
  alert: {
    icon: AlertTriangle,
    color: 'text-destructive',
    bg: 'bg-destructive/10',
    border: 'border-destructive/20',
  },
  opportunity: {
    icon: Lightbulb,
    color: 'text-green-600 dark:text-green-400',
    bg: 'bg-green-500/10',
    border: 'border-green-500/20',
  },
  risk: {
    icon: Shield,
    color: 'text-accent',
    bg: 'bg-accent/10',
    border: 'border-accent/20',
  },
  insight: {
    icon: Lightbulb,
    color: 'text-purple-600 dark:text-purple-400',
    bg: 'bg-purple-500/10',
    border: 'border-purple-500/20',
  },
  news: {
    icon: TrendingUp,
    color: 'text-muted-foreground',
    bg: 'bg-muted',
    border: 'border-border',
  },
};

const priorityColors = {
  high: 'bg-destructive/10 text-destructive border-destructive/20',
  medium: 'bg-yellow-500/10 text-yellow-600 dark:text-yellow-400 border-yellow-500/20',
  low: 'bg-muted text-muted-foreground border-border',
};

export function InsightCard({
  type,
  title,
  description,
  priority,
  actionItems = [],
  relatedEntities = [],
  relevance,
  category,
  timestamp,
  onAction,
  onDismiss,
}: InsightCardProps) {
  const config = typeConfig[type] || typeConfig.insight;
  const Icon = config.icon;

  return (
    <Card className={`${config.border} ${config.bg} transition-all hover:shadow-md`}>
      <CardHeader className="py-3 px-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className={`p-1.5 rounded-lg ${config.bg}`}>
              <Icon className={`h-4 w-4 ${config.color}`} />
            </div>
            <CardTitle className="text-sm font-semibold">{title}</CardTitle>
          </div>
          <div className="flex items-center gap-2">
            {priority && (
              <Badge variant="outline" className={`text-xs ${priorityColors[priority]}`}>
                {priority}
              </Badge>
            )}
            {category && (
              <Badge variant="secondary" className="text-xs">
                {category}
              </Badge>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="px-4 pb-4 pt-0 space-y-3">
        <p className="text-sm text-foreground">{description}</p>

        {relevance && (
          <p className="text-xs text-muted-foreground italic">
            Relevance: {relevance}
          </p>
        )}

        {actionItems.length > 0 && (
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground">Suggested Actions:</p>
            <ul className="space-y-1">
              {actionItems.map((item, index) => (
                <li
                  key={index}
                  className="flex items-start gap-2 text-xs text-muted-foreground"
                >
                  <CheckCircle2 className="h-3 w-3 mt-0.5 text-green-500 flex-shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {relatedEntities.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {relatedEntities.map((entity, index) => (
              <Badge key={index} variant="outline" className="text-xs">
                {entity}
              </Badge>
            ))}
          </div>
        )}

        {(onAction || onDismiss) && (
          <div className="flex items-center justify-between pt-2 border-t">
            {onDismiss && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onDismiss}
                className="text-xs text-muted-foreground"
              >
                Dismiss
              </Button>
            )}
            {onAction && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onAction}
                className="text-xs ml-auto"
              >
                View Details
                <ChevronRight className="h-3 w-3 ml-1" />
              </Button>
            )}
          </div>
        )}

        {timestamp && (
          <p className="text-xs text-muted-foreground text-right">{timestamp}</p>
        )}
      </CardContent>
    </Card>
  );
}
