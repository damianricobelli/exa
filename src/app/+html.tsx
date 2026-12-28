import React, { type ReactNode } from "react";

import { ScrollViewStyleReset, useServerDocumentContext } from "expo-router/html";

import domain from "@exactly/common/domain";
import { isBase } from "@exactly/common/generated/chain";
import { tenantScript } from "@exactly/common/tenants";

import appMetadata from "../../package.json";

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
              --loader-background: #fbfdfc;
              --loader-track: rgba(18, 165, 148, 0.25);
              --loader-active: #12a594;
            }

            @media (prefers-color-scheme: dark) {
              :root {
                --loader-background: #101211;
                --loader-track: rgba(11, 216, 182, 0.2);
                --loader-active: #0bd8b6;
              }
            }

            ${
              isBase
                ? css`
                    :root:not([data-tenant]) {
                      color-scheme: light;
                      --loader-background: #ffffff;
                      --loader-track: rgba(0, 0, 255, 0.25);
                      --loader-active: #0000ff;
                    }
                  `
                : ""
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
              background: var(--background, var(--loader-background)) !important;
            }

            #root {
              background: var(--background, var(--loader-background)) !important;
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

              #root {
                width: min(100vw, max(calc(100dvh * 9 / 16), 390px));
              }
            }
            /* #endregion */

            /* #region loader */
            #app-loader {
              position: fixed;
              top: 0;
              left: 0;
              width: 100%;
              height: 100%;
              display: flex;
              justify-content: center;
              align-items: center;
              background-color: var(--loader-background);
              z-index: 9999;
            }

            .app-loader-ring {
              box-sizing: border-box;
              width: 30px;
              height: 30px;
              border: 2px solid var(--loader-track);
              border-top-color: var(--loader-active);
              border-radius: 50%;
              animation: spin 700ms linear infinite;
            }

            @keyframes spin {
              0% {
                transform: rotate(0deg);
              }
              100% {
                transform: rotate(360deg);
              }
            }
            /* #endregion */
          `}
        </style>
        {isBase && (
          // eslint-disable-next-line @eslint-react/dom/no-dangerously-set-innerhtml -- cspell:ignore innerhtml
          <script dangerouslySetInnerHTML={{ __html: tenantScript }} />
        )}
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        <div id="app-loader">
          <div className="app-loader-ring" />
        </div>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}

const css = String.raw;
