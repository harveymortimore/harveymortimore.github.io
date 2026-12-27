package dumper;

import java.lang.reflect.*;
import java.nio.file.*;
import java.util.*;

/** Prints a version's trade tables as JSON. args: names file, output file. */
public class Dump {
  static Map<String, String> names = new HashMap<>();
  static StringBuilder out = new StringBuilder();

  static void str(String s) {
    out.append('"');
    for (char c : s.toCharArray()) {
      if (c == '"' || c == '\\') out.append('\\');
      out.append(c < 32 ? ' ' : c);
    }
    out.append('"');
  }

  static Object call(Object o, String cls, String method) {
    String m = names.get(cls + "#" + method);
    if (m == null) return null;
    for (Class<?> c = o.getClass(); c != null; c = c.getSuperclass()) {
      try {
        Method x = c.getDeclaredMethod(m);
        x.setAccessible(true);
        return x.invoke(o);
      } catch (NoSuchMethodException e) {
      } catch (Exception e) {
        return "failed " + e;
      }
    }
    return null;
  }

  static boolean is(Object o, String name) {
    String obf = names.get("class " + name);
    for (Class<?> c = o.getClass(); c != null; c = c.getSuperclass()) if (c.getName().equals(obf)) return true;
    return false;
  }

  static void value(Object o, int depth) throws Exception {
    if (o == null) { out.append("null"); return; }
    if (o instanceof Number || o instanceof Boolean) { out.append(o); return; }
    String full = names.get("name " + o.getClass().getName());
    if (o instanceof Optional<?> p) { value(p.orElse(null), depth); return; }
    if (o.getClass().isArray()) {
      out.append('[');
      for (int i = 0; i < Array.getLength(o); i++) { if (i > 0) out.append(','); value(Array.get(o, i), depth + 1); }
      out.append(']');
      return;
    }
    if (o instanceof Map<?, ?> m) {
      out.append('{');
      boolean first = true;
      for (Map.Entry<?, ?> e : new ArrayList<>(m.entrySet())) {
        if (!first) out.append(',');
        first = false;
        str(String.valueOf(e.getKey()));
        out.append(':');
        value(e.getValue(), depth + 1);
      }
      out.append('}');
      return;
    }
    if (o instanceof Collection<?> c) { value(c.toArray(), depth); return; }
    if (o.getClass().getName().startsWith("org.apache.commons.lang3.tuple")) {
      out.append('[');
      value(((Map.Entry<?, ?>) o).getKey(), depth + 1);
      out.append(',');
      value(((Map.Entry<?, ?>) o).getValue(), depth + 1);
      out.append(']');
      return;
    }
    if (is(o, "ItemStack")) {
      Object patch = call(o, "ItemStack", "getComponentsPatch");
      Object tag = call(o, "ItemStack", "getTag");
      out.append("{\"stack\":");
      str(o.toString());
      if (patch != null && !patch.toString().equals("{}")) { out.append(",\"extra\":"); str(patch.toString()); }
      if (tag != null) { out.append(",\"extra\":"); str(tag.toString()); }
      out.append('}');
      return;
    }
    if (is(o, "MobEffect")) { str(String.valueOf(call(o, "MobEffect", "getDescriptionId"))); return; }
    if (is(o, "StructureFeature")) { str(String.valueOf(call(o, "StructureFeature", "getFeatureName"))); return; }
    if (full != null && (full.startsWith("VillagerTrades$") || full.equals("ItemCost"))) {
      out.append("{\"is\":");
      str(full.replace("VillagerTrades$", ""));
      for (Field f : o.getClass().getDeclaredFields()) {
        if (Modifier.isStatic(f.getModifiers())) continue;
        f.setAccessible(true);
        out.append(',');
        str(names.getOrDefault(full + "." + f.getName(), f.getName()));
        out.append(':');
        value(f.get(o), depth + 1);
      }
      out.append('}');
      return;
    }
    str(o.toString().matches("\\w+@\\w+") ? nameOf(o) : o.toString());
  }

  /** 1.14 to 1.14.3 items print as a class and a number, but still hold their translation key. */
  static String nameOf(Object o) {
    for (Class<?> c = o.getClass(); c != Object.class; c = c.getSuperclass())
      for (Method m : c.getDeclaredMethods())
        if (m.getReturnType() == String.class && m.getParameterCount() == 0 && !m.getName().equals("toString")) {
          try {
            m.setAccessible(true);
            if (m.invoke(o) instanceof String s && s.matches("(item|block|enchantment)\\.minecraft\\..+")) return s;
          } catch (Exception e) {
          }
        }
    return o.toString();
  }

  static void run(String key) throws Exception {
    String at = names.get(key);
    if (at == null) return;
    int dot = at.lastIndexOf('.');
    Method m = Class.forName(at.substring(0, dot)).getDeclaredMethod(at.substring(dot + 1));
    m.setAccessible(true);
    m.invoke(null);
  }

  public static void main(String[] args) throws Exception {
    for (String line : Files.readAllLines(Path.of(args[0]))) {
      int i = line.indexOf('=');
      names.put(line.substring(0, i), line.substring(i + 1));
    }
    java.io.PrintStream quiet = System.out;
    run("shared");
    run("bootstrap");
    Class<?> trades = Class.forName(names.get("class VillagerTrades"));
    out.append('{');
    boolean first = true;
    for (Field f : trades.getDeclaredFields()) {
      if (!Modifier.isStatic(f.getModifiers()) || f.getType().isPrimitive()) continue;
      String name = names.getOrDefault("VillagerTrades." + f.getName(), f.getName());
      if (!name.contains("TRADES")) continue;
      f.setAccessible(true);
      if (!first) out.append(",\n");
      first = false;
      str(name);
      out.append(':');
      value(f.get(null), 0);
    }
    out.append('}');
    Files.writeString(Path.of(args[1]), out.toString());
    System.exit(0);
  }
}
