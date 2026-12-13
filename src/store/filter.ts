import { format } from 'date-fns';
import { create } from 'zustand';
import computed from 'zustand-middleware-computed';
import { createJSONStorage, persist } from 'zustand/middleware';
import { Filter } from '../api/type';


export enum ImageFilter {
  HAS_IMAGE = 'HAS_IMAGE',
  NO_IMAGE = 'NO_IMAGE',
  NO_FilTER = 'NO_FilTER',
}
export enum Desc {
  DESC = 'DESC',
  ASC = 'ASC',
  RANDOM = 'RANDOM',
}
interface MemoStore {
  tagFilter: string[];
  timeFilter?: Date;
  through?: string;
  textFilter?: string;
  // 筛选是否有图片
  imageFilter: ImageFilter;
  setHasImageFilter: (imageFilter: ImageFilter) => void;
  setTextFilter: (text?: string) => void;
  setTimeFilter: (time?: Date, through?: string) => void;
  setFilter: (tags: string[]) => void;
  removeTagFilter: (tag: string) => void;
  clearFilter: () => void;
  setDesc: (desc: Desc) => void;
  desc: Desc
}
interface ComputedState {
  timeFilterText: string;
  filterParams?: object;
  // 是否存在筛选
  hasFilter: boolean;
}

const useFilterStore = create(
  persist(
    computed<MemoStore, ComputedState>(
      (set, get) => ({
        tagFilter: [],
        imageFilter: ImageFilter.NO_FilTER,
        setHasImageFilter: (imageFilter: ImageFilter) => {
          set({ imageFilter });
        },
        setFilter: (tagFilter) => {
          set({ tagFilter });
        },
        setDesc: (desc) => {
          set({ desc });
        },
        setTextFilter: (text) => {
          set({ textFilter: text });
        },
        setTimeFilter: (time, through) => {
          set({ timeFilter: time, through });
        },
        removeTagFilter: (tag) => {
          set({
            tagFilter: get().tagFilter.filter((item) => item !== tag),
          });
        },
        desc: Desc.DESC,
        clearFilter: () => {
          set({
            tagFilter: [],
            timeFilter: undefined,
            through: undefined,
            textFilter: undefined,
            imageFilter: ImageFilter.NO_FilTER,
            desc: Desc.DESC,
          });
        },
      }),
      {
        timeFilterText: (state) => {
          if (!state?.timeFilter) {
            return '';
          }
          return format(new Date(state.timeFilter), 'yyyy-MM-dd') + (state.through ? ` 至 ${state.through}` : '');
        },
        hasFilter: (state) => {
          return !!(
            state.tagFilter.length > 0 ||
            state.timeFilter ||
            state.textFilter ||
            state.imageFilter !== ImageFilter.NO_FilTER
          );
        },
        filterParams: (state) => {
          if (!state.hasFilter) {
            return undefined;
          }
          const conditions = [
            ...state.tagFilter.map((item) => ({
              field_name: 'tags',
              operator: 'contains',
              value: [item]
            })),
            state.textFilter && {
              field_name: 'content',
              operator: 'contains',
              value: [state.textFilter]
            },
            state.imageFilter !== ImageFilter.NO_FilTER && {
              field_name: 'images',
              operator: state.imageFilter === ImageFilter.HAS_IMAGE ? 'isNotEmpty' : 'isEmpty',
              value: []
            },
            state.timeFilter && {
              "field_name": "created_time",
              "operator": "is",
              "value": dayBounds(state.timeFilter, state.through)
            }
          ].filter(Boolean) as Filter['conditions'];
          return conditions?.length ?? 0 > 0 ? {
            "conjunction": "and",
            "conditions": conditions
          } : undefined;
        }
      },
    ),
    {
      name: 'filter',
      storage: createJSONStorage(() => sessionStorage),
    },
  ),
);

export default useFilterStore;

export function dayBounds(time: Date, through?: string) {
  const start = new Date(time);
  start.setHours(0,0,0,0);
  const end = through ? new Date(`${through}T00:00:00`) : new Date(start);
  end.setDate(end.getDate()+1);
  return [start.toISOString(), end.toISOString()];
}
