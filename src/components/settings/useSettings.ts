import { useCallback } from "react";
import { useAppDispatch, useAppSelector } from "../../state/hooks";
import { selectEffectiveSettings } from "../../state/selectors";
import { documentActions, type SettingChange } from "../../state/slices/documentSlice";
import { draftActions } from "../../state/slices/draftSlice";
import type { TraceSettings } from "../../types";

export function useSettings() {
  const dispatch = useAppDispatch();
  const settings = useAppSelector(selectEffectiveSettings);
  const commit = useCallback(<K extends keyof TraceSettings>(field: K, value: TraceSettings[K]) => {
    dispatch(documentActions.settingChanged({ field, value } as SettingChange));
  }, [dispatch]);
  const preview = useCallback(<K extends keyof TraceSettings>(field: K, value: TraceSettings[K]) => {
    dispatch(draftActions.settingPreviewed({ field, value } as SettingChange));
  }, [dispatch]);
  return { settings, commit, preview };
}
