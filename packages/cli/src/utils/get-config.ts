import path from "path"
import { resolveImport } from "@/src/utils/resolve-import"
import { cosmiconfig } from "cosmiconfig"
import fg from "fast-glob"
import { loadConfig } from "tsconfig-paths"
import { z } from "zod"
import { getProjectInfo } from "./get-project-info"

export const DEFAULT_COMPONENTS = "@/components"
export const DEFAULT_CONTEXTS = "@/contexts"
export const DEFAULT_HOOKS = "@/hooks"
export const DEFAULT_HCAI_ICONS = "@/components/hcai-icons"
export const DEFAULT_LIB = "@/lib"
export const DEFAULT_HCAI_EXTENSIONS = "@/components/hcai-extension"
export const DEFAULT_HCAI_UI = "@/components/hcai-ui"
export const DEFAULT_HCAI_UI_PRIMITIVES = "@/components/hcai-ui-primitive"
export const DEFAULT_HCAI_UI_UTILS = "@/components/hcai-ui-utils"
export const DEFAULT_STYLES = "@/styles"

const explorer = cosmiconfig("components", {
  searchPlaces: ["components.json"],
})

export const rawConfigSchema = z.object({
  rsc: z.coerce.boolean().default(false),
  tsx: z.coerce.boolean().default(true),
  aliases: z.object({
    components: z.string(),
    contexts: z.string().optional(),
    hooks: z.string().optional(),
    hcaiIcons: z.string().optional(),
    lib: z.string().optional(),
    hcaiExtensions: z.string().optional(),
    hcaiNodes: z.string().optional(),
    hcaiUi: z.string().optional(),
    hcaiUiPrimitives: z.string().optional(),
    hcaiUiUtils: z.string().optional(),
    styles: z.string().optional(),
  }),
})

export const configSchema = rawConfigSchema.extend({
  resolvedPaths: z.object({
    cwd: z.string(),
    components: z.string(),
    contexts: z.string(),
    hooks: z.string(),
    hcaiIcons: z.string(),
    lib: z.string(),
    hcaiExtensions: z.string(),
    hcaiNodes: z.string(),
    hcaiUi: z.string(),
    hcaiUiPrimitives: z.string(),
    hcaiUiUtils: z.string(),
    styles: z.string(),
  }),
})

export const workspaceConfigSchema = z.record(configSchema)

export type RawConfig = z.infer<typeof rawConfigSchema>

export type Config = z.infer<typeof configSchema>

export async function getConfig(cwd: string) {
  const res = await explorer.search(cwd)
  let config: RawConfig

  if (!res) {
    const projectInfo = await getProjectInfo(cwd)
    config = rawConfigSchema.parse({
      rsc: projectInfo?.isRSC ?? false,
      tsx: projectInfo?.isTsx ?? true,
      aliases: {
        components: DEFAULT_COMPONENTS,
        contexts: DEFAULT_CONTEXTS,
        hooks: DEFAULT_HOOKS,
        hcaiIcons: DEFAULT_HCAI_ICONS,
        lib: DEFAULT_LIB,
        hcaiExtensions: DEFAULT_HCAI_EXTENSIONS,
        hcaiUi: DEFAULT_HCAI_UI,
        hcaiUiPrimitives: DEFAULT_HCAI_UI_PRIMITIVES,
        hcaiUiUtils: DEFAULT_HCAI_UI_UTILS,
        styles: DEFAULT_STYLES,
      },
    })
  } else {
    config = rawConfigSchema.parse(res.config)

    config.aliases = {
      components: config.aliases.components ?? DEFAULT_COMPONENTS,
      contexts: config.aliases.contexts ?? DEFAULT_CONTEXTS,
      hooks: config.aliases.hooks ?? DEFAULT_HOOKS,
      hcaiIcons: config.aliases.hcaiIcons ?? DEFAULT_HCAI_ICONS,
      lib: config.aliases.lib ?? DEFAULT_LIB,
      hcaiExtensions:
        config.aliases.hcaiExtensions ?? DEFAULT_HCAI_EXTENSIONS,
      hcaiUi: config.aliases.hcaiUi ?? DEFAULT_HCAI_UI,
      hcaiUiPrimitives:
        config.aliases.hcaiUiPrimitives ?? DEFAULT_HCAI_UI_PRIMITIVES,
      hcaiUiUtils: config.aliases.hcaiUiUtils ?? DEFAULT_HCAI_UI_UTILS,
      styles: config.aliases.styles ?? DEFAULT_STYLES,
    }
  }

  return await resolveConfigPaths(cwd, config)
}

export async function resolveConfigPaths(cwd: string, config: RawConfig) {
  // Read tsconfig.json.
  const tsConfig = await loadConfig(cwd)

  if (tsConfig.resultType === "failed") {
    throw new Error(
      `Failed to load ${config.tsx ? "tsconfig" : "jsconfig"}.json. ${
        tsConfig.message ?? ""
      }`.trim()
    )
  }

  return configSchema.parse({
    ...config,
    resolvedPaths: {
      cwd,
      components: await resolveImport(config.aliases.components, tsConfig),
      contexts: config.aliases.contexts
        ? await resolveImport(config.aliases.contexts, tsConfig)
        : path.resolve(
            (await resolveImport(config.aliases.components, tsConfig)) ?? cwd,
            "..",
            "contexts"
          ),
      hooks: config.aliases.hooks
        ? await resolveImport(config.aliases.hooks, tsConfig)
        : path.resolve(
            (await resolveImport(config.aliases.components, tsConfig)) ?? cwd,
            "..",
            "hooks"
          ),
      hcaiIcons: config.aliases.hcaiIcons
        ? await resolveImport(config.aliases.hcaiIcons, tsConfig)
        : path.resolve(
            (await resolveImport(config.aliases.components, tsConfig)) ?? cwd,
            "hcai-icons"
          ),
      lib: config.aliases.lib
        ? await resolveImport(config.aliases.lib, tsConfig)
        : path.resolve(
            (await resolveImport(DEFAULT_LIB, tsConfig)) ?? cwd,
            ".."
          ),
      hcaiExtensions: config.aliases.hcaiExtensions
        ? await resolveImport(config.aliases.hcaiExtensions, tsConfig)
        : path.resolve(
            (await resolveImport(config.aliases.components, tsConfig)) ?? cwd,
            "hcai-extension"
          ),
      hcaiUi: config.aliases.hcaiUi
        ? await resolveImport(config.aliases.hcaiUi, tsConfig)
        : path.resolve(
            (await resolveImport(config.aliases.components, tsConfig)) ?? cwd,
            "hcai-ui"
          ),
      hcaiUiPrimitives: config.aliases.hcaiUiPrimitives
        ? await resolveImport(config.aliases.hcaiUiPrimitives, tsConfig)
        : path.resolve(
            (await resolveImport(config.aliases.components, tsConfig)) ?? cwd,
            "hcai-ui-primitive"
          ),
      hcaiUiUtils: config.aliases.hcaiUiUtils
        ? await resolveImport(config.aliases.hcaiUiUtils, tsConfig)
        : path.resolve(
            (await resolveImport(config.aliases.components, tsConfig)) ?? cwd,
            "hcai-ui-utils"
          ),
      styles: config.aliases.styles
        ? await resolveImport(config.aliases.styles, tsConfig)
        : path.resolve(cwd, "styles"),
    },
  })
}

// Note: we can check for -workspace.yaml or "workspace" in package.json.
// Since cwd is not necessarily the root of the project.
// We'll instead check if ui aliases resolve to a different root.
export async function getWorkspaceConfig(config: Config) {
  const resolvedAliases: Record<string, Config> = {}

  for (const key of Object.keys(config.aliases)) {
    if (!isAliasKey(key, config)) {
      continue
    }

    const resolvedPath = config.resolvedPaths[key]
    const packageRoot = await findPackageRoot(
      config.resolvedPaths.cwd,
      resolvedPath
    )

    if (!packageRoot) {
      resolvedAliases[key] = config
      continue
    }

    resolvedAliases[key] = await getConfig(packageRoot)
  }

  const result = workspaceConfigSchema.safeParse(resolvedAliases)
  if (!result.success) {
    return null
  }

  return result.data
}

export async function findPackageRoot(cwd: string, resolvedPath: string) {
  const commonRoot = findCommonRoot(cwd, resolvedPath)
  const relativePath = path.relative(commonRoot, resolvedPath)

  const packageRoots = await fg.glob("**/package.json", {
    cwd: commonRoot,
    deep: 3,
    ignore: ["**/node_modules/**", "**/dist/**", "**/build/**", "**/public/**"],
  })

  const matchingPackageRoot = packageRoots
    .map((pkgPath) => path.dirname(pkgPath))
    .find((pkgDir) => relativePath.startsWith(pkgDir))

  return matchingPackageRoot ? path.join(commonRoot, matchingPackageRoot) : null
}

function isAliasKey(
  key: string,
  config: Config
): key is keyof Config["aliases"] {
  return Object.keys(config.resolvedPaths).includes(key)
}

export function findCommonRoot(cwd: string, resolvedPath: string) {
  const parts1 = cwd.split(path.sep)
  const parts2 = resolvedPath.split(path.sep)
  const commonParts = []

  for (let i = 0; i < Math.min(parts1.length, parts2.length); i++) {
    if (parts1[i] !== parts2[i]) {
      break
    }
    commonParts.push(parts1[i])
  }

  return commonParts.join(path.sep)
}
