'use client';

import { FileText, FileSpreadsheet, Image, File, ExternalLink, Folder } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';

interface RelatedDocument {
  id: string;
  name: string;
  mimeType: string;
  webViewLink?: string | null;
  matched_keyword?: string | null;
}

interface RelatedDocumentsProps {
  documents: RelatedDocument[];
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
  if (mimeType.includes('folder')) {
    return <Folder className="h-4 w-4 text-yellow-600" />;
  }
  return <File className="h-4 w-4 text-gray-600" />;
};

export function RelatedDocuments({ documents }: RelatedDocumentsProps) {
  if (documents.length === 0) {
    return (
      <div className="text-center py-4">
        <File className="h-8 w-8 text-gray-300 mx-auto mb-2" />
        <p className="text-sm text-gray-500">No related documents found</p>
      </div>
    );
  }

  const handleOpenDocument = (url: string | null | undefined) => {
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <ScrollArea className="h-48">
      <div className="space-y-2">
        {documents.map((doc) => (
          <div
            key={doc.id}
            className="flex items-center gap-2 p-2 rounded-lg hover:bg-gray-50 transition-colors group"
          >
            {getFileIcon(doc.mimeType)}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{doc.name}</p>
              {doc.matched_keyword && (
                <p className="text-xs text-gray-500">
                  Matched: <span className="text-orange-600">{doc.matched_keyword}</span>
                </p>
              )}
            </div>
            {doc.webViewLink && (
              <Button
                variant="ghost"
                size="sm"
                className="opacity-0 group-hover:opacity-100 h-6 w-6 p-0"
                onClick={() => handleOpenDocument(doc.webViewLink)}
              >
                <ExternalLink className="h-3 w-3" />
              </Button>
            )}
          </div>
        ))}
      </div>
    </ScrollArea>
  );
}
