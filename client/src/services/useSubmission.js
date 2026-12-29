import { useRef } from "react";

function useSubmission() {
  const lock = useRef(false);
  const previous = useRef(null);
  function start() {
    if (lock.current) return false;
    lock.current = true;
    return true;
  }
  function payload(kind, data) {
    const signature = JSON.stringify([kind,data]);
    if (previous.current?.signature !== signature) {
      const bytes = crypto.getRandomValues(new Uint8Array(16));
      const id = Array.from(bytes, b => b.toString(16).padStart(2,"0")).join("");
      previous.current = {signature, id};
    }
    return {...data, requestId:previous.current.id};
  }
  return {start, payload, clear: () => {previous.current = null;}, end: () => {lock.current = false;}};
}


export default useSubmission;
