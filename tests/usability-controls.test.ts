import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { MODULE_ORDER, MODULE_UX_META } from '../src/ui/ModuleMeta.ts';

describe('Usabilidad UX y Controles Universales', () => {
  it('MODULE_ORDER cubre exactamente los 17 talleres con metadata y criterio diario claro', () => {
    assert.equal(MODULE_ORDER.length, 17);
    const seenIds = new Set<string>();
    const seenHabits = new Set<string>();
    for (const id of MODULE_ORDER) {
      assert.ok(!seenIds.has(id), `modulo duplicado: ${id}`);
      seenIds.add(id);
      const meta = MODULE_UX_META[id];
      assert.ok(meta, `falta metadata para ${id}`);
      assert.ok(meta.title.trim().length >= 4);
      assert.ok(meta.navLabel.trim().length >= 3);
      assert.ok(meta.todayRule.trim().length >= 15, `falta todayRule en ${id}`);
      assert.ok(!seenHabits.has(meta.habitKey), `habitKey duplicado: ${meta.habitKey}`);
      seenHabits.add(meta.habitKey);
    }
  });

  it('ninguna vista o componente en src/ usa <select> ni <input type="date"> nativos', () => {
    const srcRoot = path.resolve(process.cwd(), 'src');
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.name.endsWith('.ts')) files.push(full);
      }
    };
    walk(srcRoot);

    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      assert.ok(!/<select\b/i.test(content), `Encontrado <select> nativo en ${path.relative(srcRoot, file)}`);
      assert.ok(
        !/type=["']date["']/i.test(content),
        `Encontrado <input type="date"> nativo en ${path.relative(srcRoot, file)}`
      );
    }
  });
});
