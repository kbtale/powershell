import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const manifestPath = path.resolve(__dirname, '../../data/manifest.json')

export default {
  paths() {
    if (!fs.existsSync(manifestPath)) return []
    const commands = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'))
    const limit = Number(process.env.VITEPRESS_SCRIPT_LIMIT) || 0
    const selected = limit > 0 ? commands.slice(0, limit) : commands

    return selected.map((cmd) => ({
      params: {
        script: cmd.id,
        id: cmd.id,
        title: cmd.name,
        category: cmd.category,
        description: cmd.description,
        code: cmd.rawCode,
        params: JSON.stringify(cmd.parameters || []),
        requirements: JSON.stringify(cmd.requirements || []),
        safety: JSON.stringify(cmd.safety || {}),
        relativePath: cmd.relativePath || '',
      },
    }))
  },
}
