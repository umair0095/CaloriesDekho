import React from 'react';
import { Text, type TextProps, type TextStyle } from 'react-native';
import { paper, paperFont } from './paperTheme';

/**
 * Text primitives for the Paper design system. `Serif` = Cormorant Garamond
 * (titles + big numbers), `Body` = Hanken Grotesk (everything else). Both accept
 * the usual style overrides and default to the design's primary text color.
 */

type Variant = { fontFamily: string; color: string };

function make(defaults: Variant) {
  return function PaperTextVariant({ style, children, ...rest }: TextProps) {
    return (
      <Text {...rest} style={[{ fontFamily: defaults.fontFamily, color: defaults.color } as TextStyle, style]}>
        {children}
      </Text>
    );
  };
}

/** Cormorant Garamond 600 — headings, day/meal names, big readouts. */
export const Serif = make({ fontFamily: paperFont.serif, color: paper.text });
/** Cormorant Garamond 700 — the heaviest hero numbers. */
export const SerifBold = make({ fontFamily: paperFont.serifBold, color: paper.text });
/** Hanken Grotesk 400 — body copy. */
export const Body = make({ fontFamily: paperFont.body, color: paper.textSecondary });
/** Hanken Grotesk 500. */
export const BodyMedium = make({ fontFamily: paperFont.bodyMedium, color: paper.text3 });
/** Hanken Grotesk 600 — labels, buttons, values. */
export const BodySemibold = make({ fontFamily: paperFont.bodySemibold, color: paper.text3 });
