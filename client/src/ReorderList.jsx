import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical } from 'lucide-react'

const verticalOnly = ({ transform }) => ({ ...transform, x: 0 })

function SortableRow({ id, name, disabled, className, children }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id, disabled })
  const handle = <button type="button" ref={setActivatorNodeRef} className="drag-handle"
    {...attributes} {...listeners} disabled={disabled} aria-label={'Reorder ' + name}
    title="Drag to reorder, or press Space and use the arrow keys">
    <GripVertical aria-hidden="true" />
  </button>
  return <div ref={setNodeRef} className={className} data-dragging={isDragging || undefined}
    style={{ transform: CSS.Translate.toString(transform), transition }}>
    {children(handle)}
  </div>
}

export default function ReorderList({ items, onChange, rowClass, getName, children }) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const index = item => items.findIndex(row => row.id === item?.id)
  const position = item => 'position ' + (index(item) + 1) + ' of ' + items.length
  const announcements = {
    onDragStart: ({ active }) => 'Picked up ' + getName(items[index(active)]) + ' at ' + position(active),
    onDragOver: ({ over }) => over && 'Moving to ' + position(over),
    onDragEnd: ({ over }) => over ? 'Dropped at ' + position(over) : 'Move canceled',
    onDragCancel: () => 'Move canceled',
  }

  function drop({ active, over }) {
    const from = index(active)
    const to = index(over)
    if (from >= 0 && to >= 0 && from !== to) onChange(arrayMove(items, from, to))
  }

  return <DndContext sensors={sensors} collisionDetection={closestCenter} modifiers={[verticalOnly]}
    accessibility={{ announcements }} onDragEnd={drop}>
    <SortableContext items={items} strategy={verticalListSortingStrategy}>
      {items.map((item, i) => <SortableRow key={item.id} id={item.id} name={getName(item)}
        className={rowClass} disabled={items.length < 2}>
        {handle => children(item, i, handle)}
      </SortableRow>)}
    </SortableContext>
  </DndContext>
}
