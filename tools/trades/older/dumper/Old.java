package dumper;

import java.lang.reflect.*;
import java.nio.file.*;
import java.util.*;

/** Reads items and trade arrays out of the versions without published names (1.3.1 to 1.14.3).
 *  args: class of the villager, output file, startup call or load:<block class>, then expressions such as rg.T.bT or adb.a(ajn.L). */
public class Old {
  static Map<String, Object> registry = new HashMap<>();
  static String quote(String s) { return '"' + s.replace("\\", "\\\\").replace("\"", "\\\"").replace("\n", " ") + '"'; }

  static Object field(Class<?> c, Object on, String name) throws Exception {
    for (Class<?> k = c; k != null; k = k.getSuperclass())
      for (Field f : k.getDeclaredFields())
        if (f.getName().equals(name) && (on != null || Modifier.isStatic(f.getModifiers()))) { f.setAccessible(true); return f.get(on); }
    throw new NoSuchFieldException(c + "." + name);
  }

  static Object eval(String e) throws Exception {
    e = e.trim();
    int open = e.indexOf('(');
    if (open > 0) {
      String[] at = e.substring(0, open).split("\\.");
      Object arg = eval(e.substring(open + 1, e.length() - 1));
      for (Method m : Class.forName(at[0]).getDeclaredMethods())
        if (m.getName().equals(at[1]) && Modifier.isStatic(m.getModifiers()) && m.getParameterCount() == 1 && m.getParameterTypes()[0].isInstance(arg)) { m.setAccessible(true); return m.invoke(null, arg); }
      throw new Exception("no method for " + e);
    }
    String[] p = e.split("\\.");
    Object o = field(Class.forName(p[0]), null, p[1]);
    for (int i = 2; i < p.length; i++) o = field(o.getClass(), o, p[i]);
    return o;
  }

  /** An item's own name: from its registry, or its translation key. */
  static String item(Object o) throws Exception {
    if (o == null) return null;
    if (o instanceof Integer) return "id:" + o;
    for (Class<?> c = o.getClass(); c != Object.class; c = c.getSuperclass())
      for (Method m : c.getDeclaredMethods())
        if (m.getReturnType() == String.class && m.getParameterCount() == 0 && !m.getName().equals("toString")) {
          m.setAccessible(true);
          try { String s = (String) m.invoke(o); if (s != null && s.matches("(item|block)\\.minecraft\\..+")) return s; } catch (InvocationTargetException x) {}
        }
    for (Class<?> c = o.getClass(); c != Object.class; c = c.getSuperclass())
      for (Field f : c.getDeclaredFields())
        if (Modifier.isStatic(f.getModifiers()) && !f.getType().isPrimitive() && !f.getType().isArray()) {
          f.setAccessible(true);
          Object r = f.get(null);
          if (r == null) continue;
          for (Class<?> k = r.getClass(); k != null && k != Object.class; k = k.getSuperclass())
            for (Method m : k.getDeclaredMethods())
              if (m.getParameterCount() == 1 && m.getParameterTypes()[0] == Object.class && !m.getReturnType().isPrimitive() && !m.getName().equals("equals")) {
                m.setAccessible(true);
                try { Object s = m.invoke(r, o); if (s != null && s.toString().matches("minecraft:\\w+")) return s.toString(); } catch (InvocationTargetException x) {}
              }
        }
    return "?" + o;
  }

  static void show(Object o, StringBuilder out) throws Exception {
    if (o == null) { out.append("null"); return; }
    if (o.getClass().isArray()) {
      out.append('[');
      for (int i = 0; i < Array.getLength(o); i++) { if (i > 0) out.append(",\n"); show(Array.get(o, i), out); }
      out.append(']');
      return;
    }
    out.append("{\"class\":").append(quote(o.getClass().getName())).append(",\"makers\":").append(o.getClass().getDeclaredConstructors().length).append(",\"fields\":[");
    boolean first = true;
    for (Field f : o.getClass().getDeclaredFields()) {
      if (Modifier.isStatic(f.getModifiers())) continue;
      f.setAccessible(true);
      if (!first) out.append(',');
      first = false;
      part(f.get(o), out);
    }
    out.append("]}");
  }

  static void part(Object v, StringBuilder out) throws Exception {
    if (v == null) { out.append("null"); return; }
    if (v instanceof String s) { out.append(quote(s)); return; }
    if (v instanceof Enum<?> e) { out.append(quote(e.name())); return; }
    // A price range is a pair of whole numbers.
    List<Object> own = new ArrayList<>();
    for (Class<?> c = v.getClass(); c != Object.class; c = c.getSuperclass())
      for (Field f : c.getDeclaredFields()) if (!Modifier.isStatic(f.getModifiers())) { f.setAccessible(true); own.add(f.get(v)); }
    if (own.size() == 2 && own.get(0) instanceof Integer && own.get(1) instanceof Integer) { out.append(own); return; }
    // An item stack holds an item; an item has a name.
    if (v.toString().matches("\\d+x.*")) {
      Object item = null;
      List<Integer> numbers = new ArrayList<>();
      for (Field f : v.getClass().getDeclaredFields()) {
        if (Modifier.isStatic(f.getModifiers())) continue;
        f.setAccessible(true);
        Object x = f.get(v);
        if (x instanceof Integer n) numbers.add(n);
        else if (x != null && item == null && !item(x).startsWith("?")) item = item(x);
      }
      out.append("{\"stack\":").append(quote(v.toString())).append(",\"item\":").append(quote(String.valueOf(item))).append(",\"numbers\":").append(numbers).append('}');
      return;
    }
    out.append(quote(item(v)));
  }

  public static void main(String[] a) throws Exception {
    if (a[2].startsWith("load:")) Class.forName(a[2].substring(5));
    else {
      int dot = a[2].indexOf('.');
      Method m = Class.forName(a[2].substring(0, dot)).getDeclaredMethod(a[2].substring(dot + 1));
      m.setAccessible(true);
      m.invoke(null);
    }
    StringBuilder out = new StringBuilder("{\"items\":{");
    for (int i = 3; i < a.length; i++) {
      if (i > 3) out.append(',');
      Object o = eval(a[i]);
      out.append(quote(a[i])).append(':').append(quote(item(o)));
    }
    out.append("},\"trades\":");
    Object table = null;
    for (Field f : Class.forName(a[0]).getDeclaredFields())
      if (Modifier.isStatic(f.getModifiers()) && f.getType().getName().startsWith("[[[[L")) { f.setAccessible(true); table = f.get(null); }
    show(table, out);
    out.append('}');
    Files.writeString(Path.of(a[1]), out.toString());
    System.exit(0);
  }
}
