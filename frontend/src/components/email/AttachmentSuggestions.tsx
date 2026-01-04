'use client';

import { useState, useEffect } from 'react';
import { Paperclip, FileText, FileSpreadsheet, Image, File, Loader2, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { api } from '@/lib/api';

interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  webViewLink?: string;
  iconLink?: string;
  modifiedTime?: string;
  matched_keyword?: string;
}

interface AttachmentSuggestionsProps {
  emailSubject?: string;
  emailBody?: string;
  onAttach: (file: DriveFile) => void;
  attachedFiles?: DriveFile[];
  onRemove?: (fileId: string) => void;
}

const getFileIcon = (mimeType: string) => {
  if (mimeType.includes('spreadsheet') || mimeType.includes('excel')) {
    return <FileSpreadsheet className="h-4 w-4 text-green-600" />;
  }
  if (mimeType.includes('document') || mimeType.includes('word') || mimeType.includes('pdf')) {
    return <FileText className="h-4 w-4 text-blue-600" />;
  }
  if (mimeType.includes('image')) {
    return <Image className="h-4 w-4 text-purple-600" />;
  }
  if (mimeType.includes('presentation') || mimeType.includes('powerpoint')) {
    return <FileText className="h-4 w-4 text-orange-600" />;
  }
  return <File className="h-4 w-4 text-gray-600" />;
};

export function AttachmentSuggestions({
  emailSubject = '',
  emailBody = '',
  onAttach,
  attachedFiles = [],
  onRemove,
}: AttachmentSuggestionsProps) {
  const [suggestions, setSuggestions] = useState<DriveFile[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  // Fetch suggestions when content changes
  useEffect(() => {
    const fetchSuggestions = async () => {
      if (!emailSubject && !emailBody) {
        setSuggestions([]);
        return;
      }

      setIsLoading(true);
      try {
        const response = await api.post<{ success: boolean; data: DriveFile[] }>(
          '/api/drive/suggest',
          {
            subject: emailSubject,
            body: emailBody,
            max_suggestions: 5,
          }
        );

        if (response.success) {
          // Filter out already attached files
          const attachedIds = new Set(attachedFiles.map(f => f.id));
          setSuggestions(response.data.filter(f => !attachedIds.has(f.id)));
        }
      } catch (err) {
        console.error('Failed to fetch attachment suggestions:', err);
        setSuggestions([]);
      } finally {
        setIsLoading(false);
        setHasSearched(true);
      }
    };

    // Debounce the search
    const timer = setTimeout(fetchSuggestions, 500);
    return () => clearTimeout(timer);
  }, [emailSubject, emailBody, attachedFiles]);

  const handleAttach = (file: DriveFile) => {
    onAttach(file);
    setSuggestions(prev => prev.filter(f => f.id !== file.id));
  };

  if (!hasSearched && !isLoading && suggestions.length === 0 && attachedFiles.length === 0) {
    return null;
  }

  return (
    <Card className="border-gray-200 bg-gray-50/50">
      <CardContent className="p-3">
        <div className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-2">
          <Paperclip className="h-4 w-4" />
          Attachments
        </div>

        {/* Attached files */}
        {attachedFiles.length > 0 && (
          <div className="space-y-1 mb-3">
            {attachedFiles.map((file) => (
              <div
                key={file.id}
                className="flex items-center justify-between rounded bg-white px-2 py-1.5 border border-gray-200"
              >
                <div className="flex items-center gap-2 min-w-0">
                  {getFileIcon(file.mimeType)}
                  <span className="text-sm truncate">{file.name}</span>
                </div>
                {onRemove && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onRemove(file.id)}
                    className="h-6 w-6 p-0 text-gray-400 hover:text-red-500"
                  >
                    <X className="h-3 w-3" />
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Suggestions */}
        {isLoading ? (
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <Loader2 className="h-3 w-3 animate-spin" />
            Finding relevant files...
          </div>
        ) : suggestions.length > 0 ? (
          <div className="space-y-1">
            <span className="text-xs text-gray-500">Suggested files:</span>
            {suggestions.map((file) => (
              <div
                key={file.id}
                className="flex items-center justify-between rounded bg-white px-2 py-1.5 border border-dashed border-gray-300 hover:border-orange-300 hover:bg-orange-50/50 transition-colors"
              >
                <div className="flex items-center gap-2 min-w-0">
                  {getFileIcon(file.mimeType)}
                  <div className="min-w-0">
                    <span className="text-sm truncate block">{file.name}</span>
                    {file.matched_keyword && (
                      <span className="text-xs text-gray-400">
                        Matched: {file.matched_keyword}
                      </span>
                    )}
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleAttach(file)}
                  className="h-6 px-2 text-orange-600 hover:text-orange-700 hover:bg-orange-100"
                >
                  <Plus className="h-3 w-3 mr-1" />
                  Add
                </Button>
              </div>
            ))}
          </div>
        ) : hasSearched && attachedFiles.length === 0 ? (
          <p className="text-xs text-gray-400">No file suggestions available</p>
        ) : null}
      </CardContent>
    </Card>
  );
}
