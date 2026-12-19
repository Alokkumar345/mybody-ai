import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Edit3,
  Plus,
  Search,
  Trash2,
  Utensils,
} from 'lucide-react';
import { ApiError, apiRequest } from '../lib/api';
import { fmt, todayIso } from '../lib/utils';
import type { DailyNutritionData, FoodItem, FoodLogItem } from '../types';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  LoadingState,
  Modal,
  PageHeader,
  Select,
} from '../components/ui';

const MEALS: { key: 'breakfast' | 'lunch' | 'dinner' | 'snacks'; label: string }[] = [
  { key: 'breakfast', label: 'Breakfast' },
  { key: 'lunch', label: 'Lunch' },
  { key: 'dinner', label: 'Dinner' },
  { key: 'snacks', label: 'Snacks' },
];

export function FoodDiaryPage() {
  const [logDate, setLogDate] = useState(todayIso());
  const [daily, setDaily] = useState<DailyNutritionData | null>(null);
  const [loading, setLoading] = useState(true);

  // Search state
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [categories, setCategories] = useState<string[]>([]);
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [selectedFood, setSelectedFood] = useState<FoodItem | null>(null);

  // Add form
  const [mealType, setMealType] = useState<'breakfast' | 'lunch' | 'dinner' | 'snacks'>('breakfast');
  const [quantity, setQuantity] = useState('1');
  const [servingUnit, setServingUnit] = useState<'grams' | 'ml' | 'pieces' | 'bowls'>('pieces');
  const [notes, setNotes] = useState('');
  const [adding, setAdding] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Duplicate guard modal
  const [dupMessage, setDupMessage] = useState<string | null>(null);

  // Edit modal
  const [editingLog, setEditingLog] = useState<FoodLogItem | null>(null);
  const [editQty, setEditQty] = useState('');
  const [editUnit, setEditUnit] = useState<'grams' | 'ml' | 'pieces' | 'bowls'>('grams');
  const [editMeal, setEditMeal] = useState<'breakfast' | 'lunch' | 'dinner' | 'snacks'>('lunch');

  // Custom food modal
  const [customOpen, setCustomOpen] = useState(false);
  const [customForm, setCustomForm] = useState({
    name: '',
    category: 'Custom',
    default_serving_unit: 'grams' as 'grams' | 'ml' | 'pieces' | 'bowls',
    grams_per_piece: '',
    grams_per_bowl: '',
    source: 'User-provided nutrition label',
    calories: '',
    protein: '',
    carbs: '',
    fat: '',
    fibre: '',
    calcium: '',
    iron: '',
    vitamin_c: '',
    vitamin_d: '',
    vitamin_b12: '',
  });

  const loadDaily = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<DailyNutritionData>(`/foods/daily?log_date=${logDate}`);
      setDaily(res);
    } catch (e) {
      setFeedback({ type: 'err', text: e instanceof Error ? e.message : 'Failed to load food diary' });
    } finally {
      setLoading(false);
    }
  }, [logDate]);

  const searchFoods = useCallback(async (q: string, cat: string) => {
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (cat && cat !== 'All') params.set('category', cat);
    const res = await apiRequest<FoodItem[]>(`/foods/search?${params.toString()}`);
    setFoods(res);
  }, []);

  useEffect(() => {
    void loadDaily();
  }, [loadDaily]);

  useEffect(() => {
    void apiRequest<string[]>('/foods/categories').then(setCategories).catch(() => {});
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void searchFoods(query, category).catch(() => {});
    }, 180);
    return () => clearTimeout(t);
  }, [query, category, searchFoods]);

  const selectFood = (food: FoodItem) => {
    setSelectedFood(food);
    setServingUnit(food.default_serving_unit);
    setQuantity(food.default_serving_unit === 'grams' ? '100' : food.default_serving_unit === 'ml' ? '250' : '1');
    setFeedback(null);
  };

  const submitAdd = async (confirmDuplicate = false) => {
    if (!selectedFood) return;
    const qtyNum = Number(quantity);
    if (!qtyNum || qtyNum <= 0) {
      setFeedback({ type: 'err', text: 'Enter a valid positive quantity.' });
      return;
    }
    setAdding(true);
    setFeedback(null);
    try {
      await apiRequest<FoodLogItem>('/foods/logs', {
        method: 'POST',
        body: JSON.stringify({
          food_id: selectedFood.id,
          log_date: logDate,
          meal_type: mealType,
          quantity: qtyNum,
          serving_unit: servingUnit,
          notes: notes.trim() || null,
          confirm_duplicate: confirmDuplicate,
        }),
      });
      setDupMessage(null);
      setNotes('');
      setFeedback({ type: 'ok', text: `Added ${selectedFood.name} to ${mealType}.` });
      await loadDaily();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        setDupMessage(e.message);
      } else {
        setFeedback({ type: 'err', text: e instanceof Error ? e.message : 'Failed to log food.' });
      }
    } finally {
      setAdding(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!editingLog) return;
    if (!Number(editQty) || Number(editQty) <= 0) {
      setFeedback({ type: 'err', text: 'Quantity must be greater than zero.' });
      return;
    }
    try {
      await apiRequest(`/foods/logs/${editingLog.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          quantity: Number(editQty),
          serving_unit: editUnit,
          meal_type: editMeal,
        }),
      });
      setEditingLog(null);
      await loadDaily();
    } catch (e) {
      setFeedback({ type: 'err', text: e instanceof Error ? e.message : 'Failed to update entry.' });
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiRequest(`/foods/logs/${id}`, { method: 'DELETE' });
      await loadDaily();
    } catch (e) {
      setFeedback({ type: 'err', text: e instanceof Error ? e.message : 'Failed to delete entry.' });
    }
  };

  const handleCreateCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    const parseOpt = (v: string) => (v.trim() === '' ? null : Number(v));
    try {
      const created = await apiRequest<FoodItem>('/foods/custom', {
        method: 'POST',
        body: JSON.stringify({
          name: customForm.name.trim(),
          category: customForm.category.trim() || 'Custom',
          default_serving_unit: customForm.default_serving_unit,
          grams_per_piece: parseOpt(customForm.grams_per_piece),
          grams_per_bowl: parseOpt(customForm.grams_per_bowl),
          source: customForm.source.trim() || 'User-provided',
          nutrients_per_100g: {
            calories: parseOpt(customForm.calories),
            protein: parseOpt(customForm.protein),
            carbs: parseOpt(customForm.carbs),
            fat: parseOpt(customForm.fat),
            fibre: parseOpt(customForm.fibre),
            calcium: parseOpt(customForm.calcium),
            iron: parseOpt(customForm.iron),
            vitamin_c: parseOpt(customForm.vitamin_c),
            vitamin_d: parseOpt(customForm.vitamin_d),
            vitamin_b12: parseOpt(customForm.vitamin_b12),
          },
        }),
      });
      setCustomOpen(false);
      setCustomForm({
        name: '', category: 'Custom', default_serving_unit: 'grams', grams_per_piece: '',
        grams_per_bowl: '', source: 'User-provided nutrition label', calories: '', protein: '',
        carbs: '', fat: '', fibre: '', calcium: '', iron: '', vitamin_c: '', vitamin_d: '', vitamin_b12: '',
      });
      await searchFoods(query, category);
      selectFood(created);
      setFeedback({ type: 'ok', text: `Created custom food '${created.name}'. Unspecified micronutrients are marked missing (not invented).` });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Failed to create custom food.' });
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Food Diary"
        subtitle="Log Indian meals by grams, ml, pieces, or bowls with duplicate protection & transparent estimates"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={logDate}
              onChange={(e) => setLogDate(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs focus-ring dark:border-[#24392f] dark:bg-[#0c1410]"
            />
            <Button size="sm" variant="secondary" onClick={() => setCustomOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Custom Food
            </Button>
          </div>
        }
      />

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs ${
            feedback.type === 'ok'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Search & Log Builder */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <div className="mb-3 flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                placeholder="Search e.g. chapati, paneer, dal, milk, egg, banana, rice..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus-ring dark:border-[#24392f] dark:bg-[#0c1410]"
              />
            </div>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus-ring dark:border-[#24392f] dark:bg-[#0c1410]"
            >
              <option value="All">All categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
            {foods.map((f) => {
              const cal = f.nutrients.find((n) => n.nutrient_key === 'calories')?.amount_per_100g;
              const pro = f.nutrients.find((n) => n.nutrient_key === 'protein')?.amount_per_100g;
              const selected = selectedFood?.id === f.id;
              return (
                <button
                  key={f.id}
                  onClick={() => selectFood(f)}
                  className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left transition-colors ${
                    selected
                      ? 'border-emerald-500 bg-emerald-500/10'
                      : 'border-slate-200 hover:bg-slate-50 dark:border-[#1f3028] dark:hover:bg-[#15201c]'
                  }`}
                >
                  <div className="min-w-0 pr-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-sm font-medium">{f.name}</p>
                      {f.is_demo_seed && <Badge tone="slate">Ref Est.</Badge>}
                      {f.is_custom && <Badge tone="blue">Custom</Badge>}
                      {f.missing_nutrients_count > 0 && <Badge tone="amber">Partial</Badge>}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-emerald-200/50">
                      {f.category}
                      {f.piece_label ? ` • ${f.piece_label}` : ''}
                      {f.bowl_label ? ` • ${f.bowl_label}` : ''}
                    </p>
                  </div>
                  <div className="shrink-0 text-right text-xs">
                    <p className="font-semibold">{cal !== null && cal !== undefined ? `${fmt(cal, 0)} kcal` : '—'}</p>
                    <p className="text-[11px] text-emerald-600 dark:text-emerald-400">
                      {pro !== null && pro !== undefined ? `${fmt(pro, 1)}g P / 100g` : '—'}
                    </p>
                  </div>
                </button>
              );
            })}
            {foods.length === 0 && (
              <p className="py-6 text-center text-xs text-slate-500">
                No foods matched. Click &ldquo;Custom Food&rdquo; to add it with label nutrition data.
              </p>
            )}
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <h2 className="mb-3 text-sm font-semibold">Add Food Entry</h2>
          {!selectedFood ? (
            <EmptyState
              icon={<Utensils className="h-5 w-5" />}
              title="Select a food"
              description="Choose any Indian food from the list or add a custom item."
            />
          ) : (
            <div className="space-y-3">
              <div className="card-elevated p-3">
                <p className="text-sm font-semibold">{selectedFood.name}</p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-emerald-200/60">
                  Source: {selectedFood.source}
                </p>
                {selectedFood.missing_nutrients_count > 0 && (
                  <p className="mt-1 flex items-center gap-1 text-[11px] text-amber-500">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    {selectedFood.missing_nutrients_count} micronutrient(s) missing — never invented.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Quantity"
                  type="number"
                  step="0.25"
                  min="0.1"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                />
                <Select
                  label="Unit"
                  value={servingUnit}
                  onChange={(e) => setServingUnit(e.target.value as 'grams' | 'ml' | 'pieces' | 'bowls')}
                >
                  <option value="grams">Grams (g)</option>
                  <option value="ml">Millilitres (ml)</option>
                  <option value="pieces">Pieces</option>
                  <option value="bowls">Bowls / Katori</option>
                </Select>
              </div>

              {(() => {
                const qty = Number(quantity) || 0;
                const g =
                  servingUnit === 'grams'
                    ? qty
                    : servingUnit === 'ml'
                    ? qty * (selectedFood.grams_per_ml || 1)
                    : servingUnit === 'pieces'
                    ? qty * (selectedFood.grams_per_piece || 50)
                    : qty * (selectedFood.grams_per_bowl || 150);
                const cal100 = selectedFood.nutrients.find((n) => n.nutrient_key === 'calories')?.amount_per_100g;
                const pro100 = selectedFood.nutrients.find((n) => n.nutrient_key === 'protein')?.amount_per_100g;
                const estCal = cal100 !== null && cal100 !== undefined ? (cal100 * g) / 100 : null;
                const estPro = pro100 !== null && pro100 !== undefined ? (pro100 * g) / 100 : null;
                return (
                  <p className="rounded-lg bg-emerald-500/10 px-3 py-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                    Preview: ~{fmt(g, 0)}g • {estCal !== null ? `${fmt(estCal, 0)} kcal` : 'kcal missing'} •{' '}
                    {estPro !== null ? `${fmt(estPro, 1)}g protein` : 'protein missing'}
                  </p>
                );
              })()}

              <Select
                label="Meal"
                value={mealType}
                onChange={(e) => setMealType(e.target.value as 'breakfast' | 'lunch' | 'dinner' | 'snacks')}
              >
                {MEALS.map((m) => (
                  <option key={m.key} value={m.key}>{m.label}</option>
                ))}
              </Select>

              <Input
                label="Notes (optional)"
                placeholder="e.g., cooked with 1 tsp oil"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />

              <Button className="w-full" loading={adding} onClick={() => void submitAdd(false)}>
                <Plus className="h-4 w-4" />
                Add to {mealType.charAt(0).toUpperCase() + mealType.slice(1)}
              </Button>
            </div>
          )}
        </Card>
      </div>

      {/* Transparency Warnings */}
      {daily && daily.warnings.length > 0 && (
        <div className="space-y-1.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-800 dark:text-amber-200">
          {daily.warnings.map((w, idx) => (
            <p key={idx} className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{w}</span>
            </p>
          ))}
        </div>
      )}

      {/* Daily Summary Strip */}
      {daily && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {[
            { label: 'Calories', val: `${fmt(daily.totals.calories, 0)} kcal` },
            { label: 'Protein', val: `${fmt(daily.totals.protein, 1)} g` },
            { label: 'Carbs', val: `${fmt(daily.totals.carbs, 1)} g` },
            { label: 'Fat', val: `${fmt(daily.totals.fat, 1)} g` },
            { label: 'Fibre', val: `${fmt(daily.totals.fibre, 1)} g` },
          ].map((t) => (
            <Card key={t.label} className="p-3 text-center">
              <p className="text-[11px] text-slate-500 dark:text-emerald-200/60">{t.label}</p>
              <p className="text-base font-bold">{t.val}</p>
            </Card>
          ))}
        </div>
      )}

      {/* Meal Sections */}
      {loading ? (
        <LoadingState />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {MEALS.map(({ key, label }) => {
            const items = daily?.meals[key] || [];
            const mealCal = items.reduce((s, i) => s + (i.nutrients.calories || 0), 0);
            const mealPro = items.reduce((s, i) => s + (i.nutrients.protein || 0), 0);
            return (
              <Card key={key}>
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-semibold">{label}</h3>
                  <span className="text-xs text-slate-500 dark:text-emerald-200/60">
                    {fmt(mealCal, 0)} kcal • {fmt(mealPro, 1)}g P
                  </span>
                </div>
                {items.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 py-5 text-center text-xs text-slate-400 dark:border-[#1f3028]">
                    Nothing logged for {label.toLowerCase()} yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {items.map((item) => (
                      <div key={item.id} className="card-elevated flex items-start justify-between gap-2 p-3">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold">{item.food_name}</p>
                          <p className="text-[11px] text-slate-500 dark:text-emerald-200/60">
                            {item.quantity} {item.serving_unit} (~{fmt(item.grams_equivalent, 0)}g) •{' '}
                            {fmt(item.nutrients.calories, 0)} kcal • {fmt(item.nutrients.protein, 1)}g P
                          </p>
                          {item.warnings.length > 0 && (
                            <p className="mt-1 text-[10px] text-amber-500">{item.warnings[0]}</p>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            aria-label="Edit food log"
                            onClick={() => {
                              setEditingLog(item);
                              setEditQty(String(item.quantity));
                              setEditUnit(item.serving_unit);
                              setEditMeal(item.meal_type);
                            }}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 dark:hover:bg-[#22352d]"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            aria-label="Delete food log"
                            onClick={() => void handleDelete(item.id)}
                            className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-500/10"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Duplicate Guard Modal */}
      <Modal open={!!dupMessage} title="Prevent Double-Counting" onClose={() => setDupMessage(null)}>
        <p className="text-sm text-slate-600 dark:text-emerald-100/80">{dupMessage}</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDupMessage(null)}>Cancel</Button>
          <Button onClick={() => void submitAdd(true)} loading={adding}>Yes, Log Again</Button>
        </div>
      </Modal>

      {/* Edit Log Modal */}
      <Modal open={!!editingLog} title={`Edit ${editingLog?.food_name || ''}`} onClose={() => setEditingLog(null)}>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Input label="Quantity" type="number" step="0.25" value={editQty} onChange={(e) => setEditQty(e.target.value)} />
            <Select label="Unit" value={editUnit} onChange={(e) => setEditUnit(e.target.value as 'grams' | 'ml' | 'pieces' | 'bowls')}>
              <option value="grams">Grams (g)</option>
              <option value="ml">Millilitres (ml)</option>
              <option value="pieces">Pieces</option>
              <option value="bowls">Bowls</option>
            </Select>
          </div>
          <Select label="Meal" value={editMeal} onChange={(e) => setEditMeal(e.target.value as 'breakfast' | 'lunch' | 'dinner' | 'snacks')}>
            {MEALS.map((m) => (
              <option key={m.key} value={m.key}>{m.label}</option>
            ))}
          </Select>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setEditingLog(null)}>Cancel</Button>
            <Button onClick={() => void handleSaveEdit()}>Save Changes</Button>
          </div>
        </div>
      </Modal>

      {/* Custom Food Modal */}
      <Modal open={customOpen} title="Add Custom Food (per 100g / 100ml)" onClose={() => setCustomOpen(false)}>
        <form onSubmit={handleCreateCustom} className="space-y-3">
          <p className="text-[11px] text-slate-500 dark:text-emerald-200/60">
            Leave unknown nutrients blank — MyBody AI will mark them as missing rather than inventing values.
          </p>
          <Input label="Food Name *" required value={customForm.name} onChange={(e) => setCustomForm({ ...customForm, name: e.target.value })} placeholder="e.g., Homemade Sattu Drink" />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Category" value={customForm.category} onChange={(e) => setCustomForm({ ...customForm, category: e.target.value })} />
            <Select label="Default Unit" value={customForm.default_serving_unit} onChange={(e) => setCustomForm({ ...customForm, default_serving_unit: e.target.value as 'grams' | 'ml' | 'pieces' | 'bowls' })}>
              <option value="grams">Grams</option>
              <option value="ml">ml</option>
              <option value="pieces">Pieces</option>
              <option value="bowls">Bowls</option>
            </Select>
            <Input label="Grams per piece (optional)" type="number" step="0.1" value={customForm.grams_per_piece} onChange={(e) => setCustomForm({ ...customForm, grams_per_piece: e.target.value })} />
            <Input label="Grams per bowl (optional)" type="number" step="0.1" value={customForm.grams_per_bowl} onChange={(e) => setCustomForm({ ...customForm, grams_per_bowl: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Input label="Calories (kcal)" type="number" step="0.1" value={customForm.calories} onChange={(e) => setCustomForm({ ...customForm, calories: e.target.value })} />
            <Input label="Protein (g)" type="number" step="0.1" value={customForm.protein} onChange={(e) => setCustomForm({ ...customForm, protein: e.target.value })} />
            <Input label="Carbs (g)" type="number" step="0.1" value={customForm.carbs} onChange={(e) => setCustomForm({ ...customForm, carbs: e.target.value })} />
            <Input label="Fat (g)" type="number" step="0.1" value={customForm.fat} onChange={(e) => setCustomForm({ ...customForm, fat: e.target.value })} />
            <Input label="Fibre (g)" type="number" step="0.1" value={customForm.fibre} onChange={(e) => setCustomForm({ ...customForm, fibre: e.target.value })} />
            <Input label="Calcium (mg)" type="number" step="0.1" value={customForm.calcium} onChange={(e) => setCustomForm({ ...customForm, calcium: e.target.value })} />
            <Input label="Iron (mg)" type="number" step="0.01" value={customForm.iron} onChange={(e) => setCustomForm({ ...customForm, iron: e.target.value })} />
            <Input label="Vitamin C (mg)" type="number" step="0.1" value={customForm.vitamin_c} onChange={(e) => setCustomForm({ ...customForm, vitamin_c: e.target.value })} />
            <Input label="Vitamin D (mcg)" type="number" step="0.1" value={customForm.vitamin_d} onChange={(e) => setCustomForm({ ...customForm, vitamin_d: e.target.value })} />
            <Input label="Vitamin B12 (mcg)" type="number" step="0.01" value={customForm.vitamin_b12} onChange={(e) => setCustomForm({ ...customForm, vitamin_b12: e.target.value })} />
          </div>
          <Input label="Data Source" value={customForm.source} onChange={(e) => setCustomForm({ ...customForm, source: e.target.value })} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCustomOpen(false)}>Cancel</Button>
            <Button type="submit">Save Custom Food</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
