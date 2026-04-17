// ─── FichaX Integration ───────────────────────────────────────────────────────
// Busca receitas do FichaX via Supabase usando a sessão autenticada do usuário.
// A RLS do Supabase garante que cada usuário vê apenas suas próprias receitas.

import { supabase } from './supabaseClient'

// Usado no autocomplete de vendas (apenas nome)
export interface FichaXRecipe {
  id: number
  name: string
  category?: string | null
}

// Usado na importação para estoque (com custos calculados)
export interface FichaXRecipeFull {
  id:                   number
  name:                 string
  category?:            string | null
  total_cost:           number   // soma dos custos dos ingredientes
  portion_cost:         number   // custo por porção
  portions:             number   // quantidade de porções
  portion_weight?:      number | null
  portion_weight_unit?: string | null
}

export async function fetchFichaXRecipes(): Promise<FichaXRecipe[]> {
  const { data, error } = await supabase
    .from('recipes')
    .select('id, name, category')
    .order('name', { ascending: true })

  if (error || !data) return []
  return data as FichaXRecipe[]
}

export async function fetchFichaXRecipesFull(): Promise<FichaXRecipeFull[]> {
  const { data, error } = await supabase
    .from('recipes')
    .select('id, name, category, ingredients, total_weight, total_weight_unit, portion_weight, portion_weight_unit')
    .order('name', { ascending: true })

  if (error || !data) return []

  return (data as any[]).map(r => {
    const ingredients: { cost?: number }[] = r.ingredients || []
    const totalCost = ingredients.reduce((sum, ri) => sum + (ri.cost || 0), 0)

    // Porções = peso total / peso por porção (mesma unidade — FichaX já normaliza)
    let portions = 1
    if (r.total_weight && r.portion_weight && r.portion_weight > 0) {
      portions = Math.max(1, Math.round((r.total_weight / r.portion_weight) * 100) / 100)
    }

    return {
      id:                   r.id,
      name:                 r.name,
      category:             r.category ?? null,
      total_cost:           totalCost,
      portion_cost:         portions > 0 ? totalCost / portions : totalCost,
      portions,
      portion_weight:       r.portion_weight ?? null,
      portion_weight_unit:  r.portion_weight_unit ?? null,
    } satisfies FichaXRecipeFull
  })
}
