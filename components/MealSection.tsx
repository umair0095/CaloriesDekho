import React from 'react';
import { FoodEntry } from '../types';
import MealCard from './ui/MealCard';

type MealKey = 'breakfast' | 'lunch' | 'snack' | 'dinner';

interface MealSectionProps {
  mealKey: MealKey;
  title: string;
  entries: FoodEntry[];
  totalCalories: number;
  totalProtein?: number;
  totalCarbs?: number;
  totalFats?: number;
  onAddFood: () => void;
  onQuickAdd: (meal: MealKey) => void;
  onEditEntry: (entry: FoodEntry) => void;
  onDeleteEntry: (entryId: string) => void;
  onCopyFromYesterday?: (meal: MealKey, opts?: { silent?: boolean }) => void;
  isExpanded?: boolean;
  onToggleExpanded?: (expanded: boolean) => void;
  dragEnabled?: boolean;
  onReorderMealEntries?: (meal: MealKey, ordered: FoodEntry[]) => void;
  onReceiveEntryFromOtherMeal?: (entryId: string, fromMeal: MealKey, toMeal: MealKey) => void;
  diaryStyle?: boolean;
}

function MealSection({
  mealKey,
  title,
  entries,
  totalCalories,
  totalProtein = 0,
  totalCarbs = 0,
  totalFats = 0,
  onAddFood,
  onQuickAdd,
  onEditEntry,
  onDeleteEntry,
  onCopyFromYesterday,
  isExpanded,
  onToggleExpanded,
  dragEnabled,
  onReorderMealEntries,
  onReceiveEntryFromOtherMeal,
  diaryStyle,
}: MealSectionProps) {
  return (
    <MealCard
      sectionMeal={mealKey}
      title={title}
      entries={entries}
      totalCalories={totalCalories}
      totalProtein={totalProtein}
      totalCarbs={totalCarbs}
      totalFats={totalFats}
      onAddFood={onAddFood}
      onQuickAdd={onQuickAdd}
      onEditEntry={onEditEntry}
      onDeleteEntry={onDeleteEntry}
      onCopyFromYesterday={onCopyFromYesterday}
      isExpanded={isExpanded}
      onToggleExpanded={onToggleExpanded}
      dragEnabled={dragEnabled}
      onReorderMealEntries={onReorderMealEntries}
      onReceiveEntryFromOtherMeal={onReceiveEntryFromOtherMeal}
      diaryStyle={diaryStyle}
    />
  );
}

export default React.memo(MealSection);
