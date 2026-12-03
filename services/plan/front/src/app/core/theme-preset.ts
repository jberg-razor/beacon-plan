// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';

/** BeaconAI teal on Aura: the brand palette from the conventions, light and `.app-dark`. */
export const BeaconPreset = definePreset(Aura, {
  semantic: {
    primary: {
      50: '#effbf9',
      100: '#d7f4ef',
      200: '#b8e6e1',
      300: '#8dd3c6',
      400: '#49a98d',
      500: '#36927a',
      600: '#30856f',
      700: '#276b5a',
      800: '#1f5548',
      900: '#15443d',
      950: '#0c2b26',
    },
    colorScheme: {
      light: {
        surface: {
          0: '#ffffff',
          50: '#f5f8f8',
          100: '#eaf0f0',
          200: '#dce6e6',
          300: '#c2d1d1',
          400: '#8da4a5',
          500: '#6c8788',
          600: '#547072',
          700: '#45595b',
          800: '#2e3f40',
          900: '#15262a',
          950: '#0c191d',
        },
        primary: {
          color: '{primary.600}',
          contrastColor: '{primary.200}',
          hoverColor: '{primary.500}',
          activeColor: '{primary.700}',
        },
        highlight: {
          background: '{primary.50}',
          focusBackground: '{primary.100}',
          color: '#04515e',
          focusColor: '#04515e',
        },
        text: {
          color: '{surface.800}',
          hoverColor: '{surface.900}',
          mutedColor: '{surface.600}',
          hoverMutedColor: '{surface.700}',
        },
        content: {
          background: '{surface.0}',
          hoverBackground: '{surface.100}',
          borderColor: '{surface.200}',
          color: '{text.color}',
          hoverColor: '{text.hover.color}',
        },
        formField: {
          borderColor: '{surface.300}',
        },
      },
      dark: {
        surface: {
          0: '#ffffff',
          50: '#f5f8f8',
          100: '#eaf0f0',
          200: '#dce6e6',
          300: '#c2d1d1',
          400: '#8da4a5',
          500: '#6c8788',
          600: '#4f6668',
          700: '#2a4347',
          800: '#1d3337',
          900: '#15262a',
          950: '#0c191d',
        },
        primary: {
          color: '{primary.500}',
          contrastColor: '{primary.200}',
          hoverColor: '{primary.400}',
          activeColor: '{primary.300}',
        },
        highlight: {
          background: 'color-mix(in srgb, {primary.400}, transparent 84%)',
          focusBackground: 'color-mix(in srgb, {primary.400}, transparent 76%)',
          color: '#e9f9f2',
          focusColor: '#e9f9f2',
        },
        text: {
          color: '{surface.0}',
          hoverColor: '{surface.0}',
          mutedColor: '{surface.400}',
          hoverMutedColor: '{surface.300}',
        },
        content: {
          background: '{surface.950}',
          hoverBackground: '{surface.900}',
          borderColor: '{surface.700}',
          color: '{text.color}',
          hoverColor: '{text.hover.color}',
        },
        formField: {
          background: '{surface.950}',
          borderColor: '{surface.600}',
        },
        overlay: {
          popover: { background: '{surface.950}' },
          modal: { background: '{surface.950}' },
          select: { background: '{surface.950}' },
        },
      },
    },
  },
});
