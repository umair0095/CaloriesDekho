import { rankFoodMatch, stripSearchNoise } from '../foodSearchUtils';
import type { Food } from '../../types';

describe('stripSearchNoise', () => {
  it('removes filler tokens', () => {
    expect(stripSearchNoise('  fresh homemade chicken curry  ')).toBe('chicken curry');
  });

  it('falls back to original trim when all tokens are noise', () => {
    expect(stripSearchNoise('the a')).toBe('the a');
  });
});

describe('rankFoodMatch', () => {
  const base: Food = {
    id: '1',
    name: 'Test Dish',
    description: '',
    category: 'X',
    tags: [],
    aliases: [],
    nutrition: { calories: 1, protein: 0, carbs: 0, fat: 0 },
  };

  it('ranks exact name match best', () => {
    const food = { ...base, name: 'Chicken Karahi' };
    const loose = { ...base, name: 'Something Else' };
    expect(rankFoodMatch(food, 'Chicken Karahi')).toBeLessThan(rankFoodMatch(loose, 'Chicken Karahi'));
  });

  it('uses cookedBy when name is weak', () => {
    const withChef = {
      ...base,
      name: 'Special Plate',
      cookedBy: 'Chef Mehboob',
    };
    expect(rankFoodMatch(withChef, 'Mehboob')).toBeLessThan(9);
  });
});
