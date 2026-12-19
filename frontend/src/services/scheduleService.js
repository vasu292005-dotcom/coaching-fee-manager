function timeToMinutes(hhmm) {
  const [h, m] = String(hhmm).split(':').map(Number);
  return h * 60 + m;
}

/**
 * Class schedule service with conflict detection for teacher or room overlap.
 */
export const scheduleService = {
  findConflict(candidate, existingSchedules, ignoreId = null) {
    const cStart = timeToMinutes(candidate.startTime);
    const cEnd = timeToMinutes(candidate.endTime);

    if (cEnd <= cStart) {
      return 'End time must be after start time.';
    }

    for (const slot of existingSchedules) {
      if (ignoreId && slot.id === ignoreId) continue;
      if (slot.day !== candidate.day) continue;

      const sStart = timeToMinutes(slot.startTime);
      const sEnd = timeToMinutes(slot.endTime);
      const overlaps = cStart < sEnd && cEnd > sStart;
      if (!overlaps) continue;

      if (slot.room === candidate.room) {
        return `Room conflict: ${slot.room} is already booked (${slot.startTime}–${slot.endTime}).`;
      }
      if (slot.teacherId === candidate.teacherId) {
        return `Teacher conflict: Selected faculty has another class (${slot.startTime}–${slot.endTime}).`;
      }
    }

    return null;
  },

  createSlotPayload(formValues) {
    return {
      id: `sch-${Date.now()}`,
      batchId: formValues.batchId,
      subject: formValues.subject.trim(),
      teacherId: formValues.teacherId,
      day: formValues.day,
      startTime: formValues.startTime,
      endTime: formValues.endTime,
      room: formValues.room.trim(),
      topicFocus: formValues.topicFocus?.trim() || 'Regular Lecture',
    };
  },
};
