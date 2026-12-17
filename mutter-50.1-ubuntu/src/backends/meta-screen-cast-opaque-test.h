/* Experimental, opt-in capture-only opacity override for isolated testing. */
#pragma once

#include "clutter/clutter.h"
#include "meta/meta-window-actor.h"

typedef struct
{
  ClutterActor *actor;
  gint opacity_override;
} CaptureOpacity;

static void
capture_opacity_restore (gpointer data)
{
  CaptureOpacity *saved = data;
  clutter_actor_set_opacity_override (saved->actor, saved->opacity_override);
  g_object_unref (saved->actor);
  g_free (saved);
}

static void
capture_opacity_collect (ClutterActor *actor, GPtrArray *saved)
{
  ClutterActor *child;

  if (META_IS_WINDOW_ACTOR (actor) &&
      clutter_actor_get_opacity (actor) > 0 &&
      clutter_actor_get_opacity (actor) < 255)
    {
      CaptureOpacity *entry = g_new0 (CaptureOpacity, 1);
      entry->actor = g_object_ref (actor);
      entry->opacity_override = clutter_actor_get_opacity_override (actor);
      g_ptr_array_add (saved, entry);
      clutter_actor_set_opacity_override (actor, 255);
    }

  for (child = clutter_actor_get_first_child (actor);
       child; child = clutter_actor_get_next_sibling (child))
    capture_opacity_collect (child, saved);
}

static GPtrArray *
capture_opacity_begin (ClutterStage *stage)
{
  GPtrArray *saved = g_ptr_array_new_with_free_func (capture_opacity_restore);
  if (g_strcmp0 (g_getenv ("MUTTER_TEST_OPAQUE_CAPTURE"), "1") == 0)
    capture_opacity_collect (CLUTTER_ACTOR (stage), saved);
  return saved;
}
