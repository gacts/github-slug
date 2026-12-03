import {info, setFailed} from '@actions/core';
import {inputs, outputs} from './action';

try {
  info(JSON.stringify(inputs))
  info(JSON.stringify(outputs))
} catch (err) {
  setFailed(err instanceof Error ? err.message : String(err))
}
