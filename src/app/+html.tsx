import React, { type ReactNode } from "react";

import { ScrollViewStyleReset, useServerDocumentContext } from "expo-router/html";

import { bootScript } from "@exactly/common/boot";
import domain from "@exactly/common/domain";

import appMetadata from "../../package.json";
import Boot, { bootStyle } from "../components/desktop/boot";

export default function HTML({ children }: { children: ReactNode }) {
  const { bodyAttributes, bodyNodes, headNodes, htmlAttributes } = useServerDocumentContext();
  return (
    <html lang="en" {...htmlAttributes}>
      <head>
        <meta charSet="utf-8" />
        <title>Exa App</title>
        <meta name="title" content={appMetadata.title} />
        <meta name="description" content={appMetadata.description} />
        <meta property="og:type" content="website" />
        <meta property="og:title" content={appMetadata.title} />
        <meta property="og:description" content={appMetadata.description} />
        <meta property="og:image" content="https://assets.exactly.app/og-image.webp" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta
          name="fc:miniapp"
          content={`{"version":"1","imageUrl":"https://assets.exactly.app/miniapp-image.webp","button":{"title":"Get your card","action":{"type":"launch_miniapp","name":"${appMetadata.title}","url":"https://${domain}"}}}`}
        />
        <meta name="base:app_id" content="69a9d841964308b7af99b1aa" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <meta name="color-scheme" content="light dark" />
        <link rel="manifest" href="/manifest.json" />
        <ScrollViewStyleReset />
        <style>
          {css`
            /* #region variables */
            :root {
              color-scheme: light dark;
            }

            :root.light,
            :root.base {
              color-scheme: light;
            }

            :root.dark {
              color-scheme: dark;
            }
            /* #endregion */

            /* #region layout */
            html,
            body {
              width: 100vw;
              height: 100dvh;
              margin: 0;
              padding: 0;
              display: flex;
              justify-content: center;
              align-items: center;
              background: var(--background) !important;
            }

            #root {
              background: var(--background) !important;
              visibility: hidden;
            }
            /* #endregion */

            /* #region size */
            #root {
              width: 100vw;
              height: 100dvh;
            }

            @media (min-width: 500px) and (max-width: 759.98px) {
              html,
              body {
                background: black !important;
              }

              #app-loader,
              #root {
                width: min(100vw, max(calc(100dvh * 9 / 16), 390px));
              }
            }
            /* #endregion */

            /* #region loader */
            #app-loader {
              position: fixed;
              inset: 0;
              z-index: 9999;
              width: 100vw;
              height: 100dvh;
              margin: 0 auto;
              overflow: hidden;
            }

            ${bootStyle}/* #endregion */
          `}
        </style>
        {/* eslint-disable-next-line @eslint-react/dom/no-dangerously-set-innerhtml -- cspell:ignore innerhtml */}
        <script dangerouslySetInnerHTML={{ __html: bootScript }} />
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        <Boot />
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}

const css = String.raw;
