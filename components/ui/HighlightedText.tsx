import React from 'react';
import { Text, StyleProp, TextStyle } from 'react-native';

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function highlightPatternFromQuery(query: string): RegExp | null {
  const words = query
    .trim()
    .split(/\s+/)
    .map((w) => escapeRegExp(w))
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  if (words.length === 0) return null;
  return new RegExp(`(${words.join('|')})`, 'gi');
}

interface HighlightedTextProps {
  text: string;
  query: string;
  style?: StyleProp<TextStyle>;
  highlightStyle?: StyleProp<TextStyle>;
  numberOfLines?: number;
}

/**
 * Renders text with case-insensitive highlights for each whitespace-separated token in `query`.
 */
export default function HighlightedText({
  text,
  query,
  style,
  highlightStyle,
  numberOfLines,
}: HighlightedTextProps) {
  const re = highlightPatternFromQuery(query);
  if (!re || !text) {
    return (
      <Text style={style} numberOfLines={numberOfLines}>
        {text}
      </Text>
    );
  }

  const parts = text.split(re);
  if (parts.length <= 1) {
    return (
      <Text style={style} numberOfLines={numberOfLines}>
        {text}
      </Text>
    );
  }

  return (
    <Text style={style} numberOfLines={numberOfLines}>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <Text key={i} style={[style, highlightStyle]}>
            {part}
          </Text>
        ) : (
          <Text key={i} style={style}>
            {part}
          </Text>
        )
      )}
    </Text>
  );
}
