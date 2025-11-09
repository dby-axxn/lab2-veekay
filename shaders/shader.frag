#version 450

layout (location = 0) in vec3 f_position;
layout (location = 1) in vec3 f_normal;
layout (location = 2) in vec2 f_uv;

layout (location = 0) out vec4 final_color;

struct Material {
    vec3 ambient;
    vec3 diffuse;
    vec3 specular;
    float shininess;
};

struct Ambient_Light {
    vec3 ambient;
};

struct Spotlight {
    vec3 position;
    vec3 direction;
    float inner_cutoff;
    float outer_cutoff;

    vec3 ambient;
    vec3 diffuse;
    vec3 specular;

    float constant;
    float linear;
    float quadratic;
};

struct Directional_Light
{
    vec3 direction;
    vec3 ambient;
    vec3 diffuse;
    vec3 specular;
};

struct Point_Light
{
    vec3 position;
    vec3 ambient;
    vec3 diffuse;
    vec3 specular;
    float constant;
    float linear;
    float quadratic;
};

layout (binding = 0, std140) uniform SceneUniforms {
    mat4 view_projection;
    vec3 view_position;
    Directional_Light directional_light;
    int point_lights_count;
    int spotlights_count;
    Ambient_Light ambient_light;
};

layout (binding = 1, std140) uniform ModelUniforms {
    mat4 model;
    vec3 albedo_color;
    Material material;
};

layout (binding = 2, std430) readonly buffer PointLightBuffer {
    Point_Light point_lights[];
};

layout (binding = 3, std430) readonly buffer SpotlightsBuffer {
    Spotlight spotlights[];
};


vec3 CalcDirLight(Directional_Light light, vec3 normal, vec3 view_direction)
{
    vec3 light_direction = normalize(-light.direction);

    float diff = max(dot(normal, light_direction), 0.0f);

    vec3 half_dir = normalize(light_direction + view_direction);
    float reflect_direction = max(dot(normal, half_dir), 0.0);
    float spec = pow(reflect_direction, material.shininess);

    vec3 ambient = light.ambient * material.ambient;
    vec3 diffuse = light.diffuse * diff;
    vec3 specular = material.specular * light.specular * spec;

    return (diffuse + specular);
}

vec3 CalcPointLight(Point_Light light, vec3 normal, vec3 view_direction)
{
    vec3 light_direction = light.position - f_position;
    float _distance = length(light_direction);
    light_direction = normalize(light_direction);

    float attenuation = 1.0 / (light.constant + light.linear * _distance + light.quadratic * (_distance * _distance));

    float diff = max(dot(normal, light_direction), 0.0);

    vec3 half_dir = normalize(light_direction + view_direction);
    float reflect_direction = max(dot(normal, half_dir), 0.0);
    float spec = pow(reflect_direction, material.shininess);

    vec3 ambient = material.ambient * light.ambient * attenuation;
    vec3 diffuse = material.diffuse * light.diffuse * diff * attenuation;
    vec3 specular = material.specular * light.specular * spec * material.specular * attenuation;

    return (ambient + diffuse + specular);
}

vec3 CalcSpotLight(Spotlight light, vec3 normal, vec3 view_direction)
{
    vec3 light_direction = normalize(light.position - f_position);
    float distance = length(light.position - f_position);

    float theta = dot(light_direction, normalize(-light.direction));
    float epsilon = light.inner_cutoff - light.outer_cutoff;
    float intensity = clamp((theta - light.outer_cutoff) / epsilon, 0.0f, 1.0f);

    float attenuation = 1.0f / (light.constant +
    light.linear * distance +
    light.quadratic * (distance * distance));

    float diff = max(dot(normal, light_direction), 0.0f);

    vec3 reflectDir = reflect(-light_direction, normal);
    vec3 half_dir = normalize(light_direction + view_direction);
    float spec = pow(max(dot(normal, half_dir), 0.0), material.shininess);

    vec3 ambient = material.ambient * light.ambient * attenuation;
    vec3 diffuse = material.diffuse * light.diffuse * diff * attenuation;
    vec3 specular = material.specular * light.specular * spec * attenuation;

    diffuse *= intensity;
    specular *= intensity;

    return (ambient + diffuse + specular);
}



void main() {
    vec3 norm = normalize(f_normal);
    vec3 viewDir = normalize(view_position - f_position);

    vec3 result = vec3(0.0f);

    result += ambient_light.ambient * material.ambient;

    result += CalcDirLight(directional_light, norm, viewDir);

    for (int i = 0; i < point_lights_count; i++)
    result += CalcPointLight(point_lights[i], norm, viewDir);

    for (int i = 0; i < spotlights_count; i++)
    result += CalcSpotLight(spotlights[i], norm, viewDir);

    final_color = vec4(result * albedo_color, 1.0f);
}